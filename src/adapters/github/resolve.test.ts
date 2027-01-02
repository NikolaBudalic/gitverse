import { expect, test, vi } from "vitest";
import {
  createRepositoryReader,
  resolvePublicRepository,
  type Progress,
} from "./resolve";

const target = { owner: "demo", repo: "counter" };
const metadata = {
  full_name: "Demo/counter",
  private: false,
  default_branch: "release/v1",
};
const commitSha = "a".repeat(40);
const treeSha = "b".repeat(40);
const branch = {
  name: metadata.default_branch,
  commit: { sha: commitSha, commit: { tree: { sha: treeSha } } },
};
const blob = {
  type: "blob",
  mode: "100644",
  path: "src/main.ts",
  sha: "c".repeat(40),
  size: 200,
};
const tree = { sha: treeSha, truncated: false, tree: [blob] };

function json(data: unknown, remaining = 59, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "x-ratelimit-remaining": String(remaining),
      "x-ratelimit-reset": "1800000000",
    },
  });
}

function responses(...replies: Response[]) {
  return vi
    .fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockImplementation(() => {
      const reply = replies.shift();
      if (!reply) throw new Error("Unexpected GitHub request");
      return Promise.resolve(reply);
    });
}

test("a moving branch cannot change the pinned revision or trigger a content read", async () => {
  let currentTree = treeSha;
  const urls: string[] = [];
  const preview = await resolvePublicRepository(target, {
    transport: (url, init) => {
      urls.push(url);
      expect(init).toMatchObject({
        method: "GET",
        credentials: "omit",
        redirect: "error",
      });
      expect(new Headers(init.headers).has("authorization")).toBe(false);
      if (urls.length === 1) return Promise.resolve(json(metadata));
      if (urls.length === 2) {
        const head = json(branch, 58);
        currentTree = "d".repeat(40);
        return Promise.resolve(head);
      }
      return Promise.resolve(
        json(
          url.includes(treeSha)
            ? tree
            : { ...tree, sha: currentTree, tree: [] },
          57,
        ),
      );
    },
  });
  const base = "https://api.github.com/repos/demo/counter";
  expect(urls).toEqual([
    base,
    base + "/branches/release%2Fv1",
    base + "/git/trees/" + treeSha + "?recursive=1",
  ]);
  expect(preview).toMatchObject({
    revision: { repository: "Demo/counter", id: commitSha },
    defaultBranch: "release/v1",
    treeSha,
    treeTruncated: false,
    requests: 3,
    entries: [blob],
    quota: { remaining: 57, resetAtEpochSeconds: 1800000000 },
    estimate: {
      sourceFiles: 1,
      blobRequests: 1,
      knownBytes: 200,
      availableRequests: 32,
      canFetchAll: true,
    },
  });
});

test.each([
  { owner: "demo", repo: "../secret" },
  { owner: "demo/other", repo: "counter" },
  { owner: "demo", repo: "counter.git" },
  { owner: "demo", repo: "counter%2Fother" },
  { owner: "demo", repo: "counter?ref=main" },
  { owner: "https://github.com/demo", repo: "counter" },
])(
  "rejects unvalidated segments %j before sending a request",
  async (input) => {
    const transport = responses();
    await expect(
      resolvePublicRepository(input, { transport }),
    ).rejects.toMatchObject({ kind: "invalid-request", requests: 0 });
    expect(transport).not.toHaveBeenCalled();
  },
);

test.each([
  { step: "metadata", data: [{ ...metadata, private: true }] },
  { step: "metadata", data: [{ ...metadata, full_name: "other/counter" }] },
  { step: "branch", data: [metadata, { ...branch, name: "other" }] },
  {
    step: "branch",
    data: [metadata, { ...branch, commit: { ...branch.commit, sha: "short" } }],
  },
  { step: "tree", data: [metadata, branch, { ...tree, sha: commitSha }] },
  { step: "tree", data: [metadata, branch, { ...tree, truncated: "false" }] },
  {
    step: "tree",
    data: [metadata, branch, { ...tree, tree: [{ ...blob, size: -1 }] }],
  },
  { step: "tree", data: [metadata, branch, { ...tree, tree: [blob, blob] }] },
  {
    step: "tree",
    data: [
      metadata,
      branch,
      { ...tree, tree: [blob, { ...blob, path: "copy.ts", size: 1 }] },
    ],
  },
])(
  "rejects inconsistent $step data without continuing",
  async ({ step, data }) => {
    const transport = responses(...data.map((item) => json(item)));
    await expect(
      resolvePublicRepository(target, { transport }),
    ).rejects.toMatchObject({ kind: "invalid-response", step });
    expect(transport).toHaveBeenCalledTimes(data.length);
  },
);

test.each([0, 10])(
  "stops immediately with %i requests remaining",
  async (remaining) => {
    const transport = responses(json(metadata, remaining));
    await expect(
      resolvePublicRepository(target, { transport }),
    ).rejects.toMatchObject({
      kind: "quota",
      step: "branch",
      requests: 1,
      quota: { remaining, resetAtEpochSeconds: 1800000000 },
    });
    expect(transport).toHaveBeenCalledTimes(1);
  },
);

test("rechecks the reserve before fetching a tree", async () => {
  const transport = responses(json(metadata, 11), json(branch, 10));
  await expect(
    resolvePublicRepository(target, { transport }),
  ).rejects.toMatchObject({
    kind: "quota",
    step: "tree",
    requests: 2,
  });
  expect(transport).toHaveBeenCalledTimes(2);
});

test.each([null, "-1", "12bad"])(
  "does not assume a fresh quota for %s",
  async (value) => {
    const response = Response.json(metadata);
    if (value !== null) response.headers.set("x-ratelimit-remaining", value);
    const transport = responses(response);
    await expect(
      resolvePublicRepository(target, { transport }),
    ).rejects.toMatchObject({
      kind: "unknown-quota",
      quota: { remaining: null },
      requests: 1,
    });
    expect(transport).toHaveBeenCalledTimes(1);
  },
);

test.each([
  { status: 403, remaining: 0, message: "Forbidden", kind: "quota" },
  {
    status: 403,
    remaining: 23,
    message: "Secondary rate limit",
    kind: "quota",
  },
  { status: 403, remaining: 23, message: "Forbidden", kind: "denied" },
  { status: 404, remaining: 23, message: "Not Found", kind: "not-found" },
  {
    status: 409,
    remaining: 23,
    message: "Git Repository is empty.",
    kind: "empty",
  },
  { status: 503, remaining: 23, message: "Unavailable", kind: "http" },
])(
  "reports $status ($kind) at the branch step without retrying",
  async ({ status, remaining, message, kind }) => {
    const transport = responses(
      json(metadata),
      json({ message }, remaining, status),
    );
    await expect(
      resolvePublicRepository(target, { transport }),
    ).rejects.toMatchObject({
      kind,
      status,
      step: "branch",
      requests: 2,
      quota: { remaining },
    });
    expect(transport).toHaveBeenCalledTimes(2);
  },
);

test("preserves retry timing on a 429 without waiting or retrying", async () => {
  const response = json({ message: "Slow down" }, 53, 429);
  response.headers.set("retry-after", "45");
  const transport = responses(response);
  await expect(
    resolvePublicRepository(target, { transport }),
  ).rejects.toMatchObject({
    kind: "quota",
    status: 429,
    quota: {
      remaining: 53,
      retryAfterSeconds: 45,
      resetAtEpochSeconds: 1800000000,
    },
  });
  expect(transport).toHaveBeenCalledTimes(1);
});

test("keeps a truncated tree usable without promising all sources fit", async () => {
  const transport = responses(
    json(metadata),
    json(branch),
    json({ ...tree, truncated: true }, 21),
  );
  const result = await resolvePublicRepository(target, { transport });
  expect(result.treeTruncated).toBe(true);
  expect(result.entries).toEqual([blob]);
  expect(result.estimate).toMatchObject({
    sourceFiles: 1,
    blobRequests: 1,
    availableRequests: 11,
    knownBytes: 200,
    canFetchAll: false,
  });
  expect(transport).toHaveBeenCalledTimes(3);
});

test("returns a valid tree even if the last request uses up the budget", async () => {
  const transport = responses(
    json(metadata, 12),
    json(branch, 11),
    json(tree, 10),
  );
  const result = await resolvePublicRepository(target, { transport });
  expect(result.treeTruncated).toBe(false);
  expect(result.estimate).toMatchObject({
    availableRequests: 0,
    canFetchAll: false,
  });
  expect(transport).toHaveBeenCalledTimes(3);
});

test("a failed network call is distinct from an HTTP response", async () => {
  const transport = responses().mockRejectedValueOnce(new TypeError("offline"));
  await expect(
    resolvePublicRepository(target, { transport }),
  ).rejects.toMatchObject({
    kind: "network",
    step: "metadata",
    requests: 1,
  });
  expect(transport).toHaveBeenCalledTimes(1);
});

test("ignores a late response after cancellation and sends no further requests", async () => {
  const controller = new AbortController();
  const transport = responses().mockImplementationOnce((_, init) => {
    expect(init.signal).toBe(controller.signal);
    controller.abort();
    return Promise.resolve(json(metadata));
  });
  await expect(
    resolvePublicRepository(target, { transport, signal: controller.signal }),
  ).rejects.toMatchObject({
    name: "AbortError",
  });
  expect(transport).toHaveBeenCalledTimes(1);
});

test("the default loads without listing branches and a slash branch pins its own tree", async () => {
  const page = json([{ name: "release/v1" }, { name: "feature/UI/next" }]);
  page.headers.set("link", '<https://example.test/other>; rel="next"');
  const nextSha = "d".repeat(40);
  const nextTree = "e".repeat(40);
  const transport = responses(
    json(metadata),
    json(branch),
    json(tree),
    page,
    json([{ name: "old" }]),
    json({
      name: "feature/UI/next",
      commit: { sha: nextSha, commit: { tree: { sha: nextTree } } },
    }),
    json({ ...tree, sha: nextTree }),
  );
  const reader = createRepositoryReader(target, transport);
  const steps: Progress[] = [];
  const first = await reader.preview({
    onProgress: (progress) => steps.push(progress),
  });
  expect(first.branchName).toBe(metadata.default_branch);
  expect(steps).toEqual([
    { step: "metadata" },
    { step: "branch", name: "release/v1" },
    { step: "tree", name: "release/v1", commit: commitSha },
  ]);
  expect(transport).toHaveBeenCalledTimes(3);
  expect(await reader.listBranches(1)).toEqual({
    names: ["release/v1", "feature/UI/next"],
    nextPage: 2,
  });
  expect(await reader.listBranches(2)).toEqual({
    names: ["old"],
    nextPage: undefined,
  });
  const preview = await reader.preview({ branchName: "feature/UI/next" });
  expect(preview).toMatchObject({
    branchName: "feature/UI/next",
    defaultBranch: "release/v1",
    revision: { id: nextSha },
    treeSha: nextTree,
    requests: 7,
    estimate: { availableRequests: 28 },
  });
  const base = "https://api.github.com/repos/demo/counter";
  expect(transport.mock.calls.slice(3).map(([url]) => url)).toEqual([
    base + "/branches?per_page=30&page=1",
    base + "/branches?per_page=30&page=2",
    base + "/branches/feature%2FUI%2Fnext",
    base + "/git/trees/" + nextTree + "?recursive=1",
  ]);
});

test.each([
  "",
  "..",
  "a/../b",
  "refs//x",
  "a.lock/b",
  "a?b",
  "a b",
  "@{1}",
  "a\\b",
  "x[1]",
  "x.",
])("rejects an invalid selection %j before the first request", async (name) => {
  const transport = responses();
  await expect(
    resolvePublicRepository(target, { transport, branchName: name }),
  ).rejects.toMatchObject({ kind: "invalid-request", step: "branch" });
  expect(transport).not.toHaveBeenCalled();
});

test("a malformed branch page cannot supply a ref and the import budget covers pagination", async () => {
  const transport = responses(
    json(metadata),
    json(branch),
    json(tree),
    json([{ name: "../main" }]),
    ...Array.from({ length: 31 }, () => json([{ name: "next" }])),
  );
  const reader = createRepositoryReader(target, transport);
  await reader.preview();
  await expect(reader.listBranches(0)).rejects.toMatchObject({
    kind: "invalid-request",
  });
  await expect(reader.listBranches(1)).rejects.toMatchObject({
    kind: "invalid-response",
    step: "branches",
  });
  for (let page = 1; page <= 31; page++) await reader.listBranches(page);
  await expect(reader.preview({ branchName: "next" })).rejects.toMatchObject({
    kind: "budget",
    requests: 35,
  });
  expect(transport).toHaveBeenCalledTimes(35);
});

test("a missing default ref on a zero-size repository is only empty if there are no branches", async () => {
  for (const names of [[], [{ name: "main" }]]) {
    const transport = responses(
      json({ ...metadata, size: 0 }),
      json({ message: "Branch not found" }, 57, 404),
      json(names),
    );
    await expect(
      resolvePublicRepository(target, { transport }),
    ).rejects.toMatchObject({ kind: names.length ? "not-found" : "empty" });
    expect(transport).toHaveBeenCalledTimes(3);
  }
});

test("an aborted branch cannot consume the next tree read or change the quota", async () => {
  const controller = new AbortController();
  const transport = responses(json(metadata), json(branch), json(tree));
  const reader = createRepositoryReader(target, transport);
  await reader.preview();
  let complete: (response: Response) => void = () => {
    throw Error("No pending response");
  };
  transport
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          complete = resolve;
        }),
    )
    .mockResolvedValueOnce(json({ ...branch, name: "fast" }, 52))
    .mockResolvedValueOnce(json(tree, 51));
  const previous = reader.preview({
    branchName: "slow",
    signal: controller.signal,
  });
  await vi.waitFor(() => expect(transport).toHaveBeenCalledTimes(4));
  controller.abort();
  const latest = await reader.preview({ branchName: "fast" });
  complete(json({ ...branch, name: "slow" }, 1));
  await expect(previous).rejects.toMatchObject({ name: "AbortError" });
  expect(latest.branchName).toBe("fast");
  expect(reader.usage).toMatchObject({ requests: 6, available: 29 });
  expect(transport).toHaveBeenCalledTimes(6);
});

test("a manual retry of a failed tree stays on the original commit", async () => {
  const transport = responses(
    json(metadata),
    json(branch),
    json({ message: "Unavailable" }, 55, 503),
    json(tree),
  );
  const reader = createRepositoryReader(target, transport);
  await expect(reader.preview()).rejects.toMatchObject({
    step: "tree",
    kind: "http",
  });
  const result = await reader.preview();
  expect(result.revision.id).toBe(commitSha);
  expect(transport.mock.calls[3]?.[0]).toBe(transport.mock.calls[2]?.[0]);
  expect(transport).toHaveBeenCalledTimes(4);
});

test("a rate response blocks immediate branch paging retries", async () => {
  const limited = json({ message: "Slow down" }, 32, 429);
  limited.headers.set("retry-after", "45");
  const transport = responses(
    json(metadata),
    json(branch),
    json(tree),
    limited,
  );
  const reader = createRepositoryReader(target, transport);
  await reader.preview();
  await expect(reader.listBranches(1)).rejects.toMatchObject({ kind: "quota" });
  await expect(reader.listBranches(1)).rejects.toMatchObject({ kind: "quota" });
  expect(transport).toHaveBeenCalledTimes(4);
});
