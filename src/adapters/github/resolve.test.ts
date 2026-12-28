import { expect, test, vi } from "vitest";
import { resolvePublicRepository } from "./resolve";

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

test("validates the repository name before sending a request", async () => {
  const transport = responses();
  await expect(
    resolvePublicRepository(
      { owner: "demo", repo: "../secret" },
      { transport },
    ),
  ).rejects.toMatchObject({ kind: "invalid-request" });
  expect(transport).not.toHaveBeenCalled();
});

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
