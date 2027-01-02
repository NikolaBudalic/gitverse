import { request } from "@octokit/request";
import type { RepositoryName } from "./address";
import { z } from "zod";
import type { Revision } from "../../domain/snapshot";
import {
  availableRequests,
  maxRequests,
  estimateContents,
  type ContentEstimate,
  type Quota,
} from "./budget";
import {
  branch,
  branchName,
  branchPage,
  branchPageSize,
  metadata,
  recursiveTree,
  repositoryName,
  type TreeEntry,
} from "./schemas";

type Step = "branches" | "metadata" | "branch" | "tree";
type Failure =
  | "invalid-request"
  | "invalid-response"
  | "budget"
  | "quota"
  | "unknown-quota"
  | "denied"
  | "not-found"
  | "empty"
  | "network"
  | "http";

export class GitHubReadError extends Error {
  readonly kind: Failure;
  readonly step: Step;
  readonly requests: number;
  readonly quota: Quota;
  readonly status: number | undefined;

  constructor(
    kind: Failure,
    step: Step,
    requests: number,
    quota: Quota,
    status?: number,
  ) {
    super(`GitHub ${step} read failed: ${kind}`);
    this.name = "GitHubReadError";
    this.kind = kind;
    this.step = step;
    this.requests = requests;
    this.quota = quota;
    this.status = status;
  }
}

export interface RepositoryPreview {
  readonly revision: Revision;
  readonly defaultBranch: string;
  readonly branchName: string;
  readonly treeSha: string;
  readonly entries: readonly TreeEntry[];
  readonly treeTruncated: boolean;
  readonly requests: number;
  readonly quota: Quota;
  readonly estimate: ContentEstimate;
}

type Transport = (url: string, init: RequestInit) => Promise<Response>;

const httpError = z.object({
  response: z.object({
    status: z.int(),
    headers: z.record(z.string(), z.string()),
    data: z.unknown(),
  }),
});

function secondsOrCount(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

function failureKind(status: number, quota: Quota, body: unknown): Failure {
  const message = z.object({ message: z.string() }).safeParse(body);
  if (
    status === 429 ||
    (status === 403 &&
      (quota.remaining === 0 ||
        quota.retryAfterSeconds !== null ||
        (message.success && /rate limit/i.test(message.data.message))))
  )
    return "quota";
  if (status === 403 || status === 401) return "denied";
  if (status === 404) return "not-found";
  if (
    status === 409 &&
    message.success &&
    /repository is empty/i.test(message.data.message)
  )
    return "empty";
  return "http";
}

export type Progress =
  | { step: "metadata" }
  | { step: "branch"; name: string }
  | { step: "tree"; name: string; commit: string };

interface PreviewOptions {
  branchName?: string;
  signal?: AbortSignal;
  onProgress?: (progress: Progress) => void;
}

const unknownQuota: Quota = {
  remaining: null,
  resetAtEpochSeconds: null,
  retryAfterSeconds: null,
};

// One reader belongs to one import. Switching branches and paging through
// names must not reset the request allowance or expose another repository.
export function createRepositoryReader(
  repository: RepositoryName,
  transport: Transport = fetch,
) {
  const target = repositoryName.safeParse(repository);
  let info: z.infer<typeof metadata> | undefined;
  let pinned: z.infer<typeof branch> | undefined;
  let requests = 0;
  let quota: Quota | undefined;
  let retryAt = 0;

  function failure(kind: Failure, step: Step, status?: number) {
    return new GitHubReadError(
      kind,
      step,
      requests,
      quota ?? unknownQuota,
      status,
    );
  }

  function reserve(step: Step) {
    if (requests >= maxRequests) throw failure("budget", step);
    if (retryAt && Date.now() >= retryAt) {
      retryAt = 0;
      quota = undefined;
    }
    if (retryAt) throw failure("quota", step);
    if (quota && !(step === "metadata" && quota.remaining === null)) {
      if (quota.remaining === null) throw failure("unknown-quota", step);
      if (!availableRequests(requests, quota.remaining)) {
        retryAt = (quota.resetAtEpochSeconds ?? 0) * 1000;
        throw failure("quota", step);
      }
      // A cancelled request may still have reached GitHub.
      quota = { ...quota, remaining: quota.remaining - 1 };
    }
    requests++;
  }

  const api = request.defaults({
    headers: { "x-github-api-version": "2026-03-10" },
    request: {
      fetch: (url: string, init: RequestInit) =>
        transport(url, {
          ...init,
          credentials: "omit",
          redirect: "error",
          cache: "no-store",
        }),
    },
  });

  async function read<T>(
    step: Step,
    schema: z.ZodType<T>,
    route: string,
    signal: AbortSignal,
    params: Record<string, string | number> = {},
  ) {
    signal.throwIfAborted();
    if (!target.success) throw failure("invalid-request", step);
    reserve(step);
    const response = await api(route, {
      ...target.data,
      ...params,
      request: { signal },
    }).catch((error: unknown) => {
      signal.throwIfAborted();
      const parsed = httpError.safeParse(error);
      if (!parsed.success) throw failure("network", step);
      return parsed.data.response;
    });
    signal.throwIfAborted();
    const { headers, status } = response;
    const data: unknown = response.data;
    quota = {
      remaining: secondsOrCount(headers["x-ratelimit-remaining"]),
      resetAtEpochSeconds: secondsOrCount(headers["x-ratelimit-reset"]),
      retryAfterSeconds: secondsOrCount(headers["retry-after"]),
    };
    if (status !== 200) {
      const kind = failureKind(status, quota, data);
      if (kind === "quota") {
        retryAt =
          quota.retryAfterSeconds !== null
            ? Date.now() + quota.retryAfterSeconds * 1000
            : quota.remaining === 0 && quota.resetAtEpochSeconds !== null
              ? quota.resetAtEpochSeconds * 1000
              : Date.now() + 60_000;
      }
      throw failure(kind, step, status);
    }
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw failure("invalid-response", step);
    return { data: parsed.data, link: headers.link };
  }

  async function listBranches(
    page: number,
    signal = AbortSignal.timeout(30_000),
  ) {
    if (!info || !Number.isSafeInteger(page) || page < 1 || page > maxRequests)
      throw failure("invalid-request", "branches");
    const { data, link } = await read(
      "branches",
      branchPage,
      "GET /repos/{owner}/{repo}/branches",
      signal,
      { per_page: branchPageSize, page },
    );
    // Link indicates whether to advance. Never send a request to a server-supplied URL.
    const more = typeof link === "string" && /;\s*rel="next"/i.test(link);
    return {
      names: data.map((item) => item.name),
      nextPage: more ? page + 1 : undefined,
    };
  }

  async function preview({
    branchName: name,
    signal = AbortSignal.timeout(30_000),
    onProgress,
  }: PreviewOptions = {}): Promise<RepositoryPreview> {
    signal.throwIfAborted();
    if (!target.success) throw failure("invalid-request", "metadata");
    if (name !== undefined && !branchName.safeParse(name).success)
      throw failure("invalid-request", "branch");

    if (!info) {
      onProgress?.({ step: "metadata" });
      const { data } = await read(
        "metadata",
        metadata,
        "GET /repos/{owner}/{repo}",
        signal,
      );
      signal.throwIfAborted();
      const fullName = `${target.data.owner}/${target.data.repo}`;
      if (data.full_name.toLowerCase() !== fullName.toLowerCase())
        throw failure("invalid-response", "metadata");
      info = data;
    }
    const selected = name ?? info.default_branch;
    // A failed tree read can resume at its exact commit. Changing branches
    // discards that pin, even if the new selection fails.
    if (pinned?.name !== selected) {
      pinned = undefined;
      onProgress?.({ step: "branch", name: selected });
      const { data: head } = await read(
        "branch",
        branch,
        "GET /repos/{owner}/{repo}/branches/{branch}",
        signal,
        { branch: selected },
      ).catch(async (error: unknown) => {
        // An empty repository can advertise a default branch that has no ref.
        // A zero size alone is not proof that no commits exist.
        if (
          error instanceof GitHubReadError &&
          error.kind === "not-found" &&
          info?.size === 0 &&
          selected === info.default_branch
        ) {
          const page = await listBranches(1, signal);
          if (!page.names.length) throw failure("empty", "branch");
        }
        throw error;
      });
      signal.throwIfAborted();
      if (head.name !== selected) throw failure("invalid-response", "branch");
      pinned = head;
    }
    const head = pinned;

    // Resolve once. The branch may advance before the tree response arrives.
    const treeSha = head.commit.commit.tree.sha;
    onProgress?.({ step: "tree", name: selected, commit: head.commit.sha });
    const { data: result } = await read(
      "tree",
      recursiveTree,
      "GET /repos/{owner}/{repo}/git/trees/{tree_sha}",
      signal,
      { tree_sha: treeSha, recursive: "1" },
    );
    signal.throwIfAborted();
    if (result.sha !== treeSha) throw failure("invalid-response", "tree");
    pinned = undefined;
    return {
      revision: { repository: info.full_name, id: head.commit.sha },
      defaultBranch: info.default_branch,
      branchName: selected,
      treeSha,
      entries: result.tree,
      treeTruncated: result.truncated,
      requests,
      quota: quota ?? unknownQuota,
      estimate: estimateContents(
        result.tree,
        result.truncated,
        availableRequests(requests, quota?.remaining ?? null),
      ),
    };
  }

  return {
    preview,
    listBranches,
    get defaultBranch() {
      return info?.default_branch;
    },
    get usage() {
      return {
        requests,
        available: availableRequests(requests, quota?.remaining ?? null),
        retryAt,
      };
    },
  };
}

/** One-shot reads for callers that do not need an interactive import. */
export async function resolvePublicRepository(
  repository: RepositoryName,
  { transport, ...options }: PreviewOptions & { transport?: Transport } = {},
): Promise<RepositoryPreview> {
  return createRepositoryReader(repository, transport).preview(options);
}
