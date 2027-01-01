import { request } from "@octokit/request";
import type { RepositoryName } from "./address";
import { z } from "zod";
import type { Revision } from "../../domain/snapshot";
import {
  availableRequests,
  estimateContents,
  type ContentEstimate,
  type Quota,
} from "./budget";
import {
  branch,
  metadata,
  recursiveTree,
  repositoryName,
  type TreeEntry,
} from "./schemas";

type Step = "metadata" | "branch" | "tree";
type Failure =
  | "invalid-request"
  | "invalid-response"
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

/** Resolve a public default branch without fetching any file contents. */
export async function resolvePublicRepository(
  repository: RepositoryName,
  {
    transport = fetch,
    signal = AbortSignal.timeout(30_000),
  }: { transport?: Transport; signal?: AbortSignal } = {},
): Promise<RepositoryPreview> {
  let requests = 0;
  let quota: Quota = {
    remaining: null,
    resetAtEpochSeconds: null,
    retryAfterSeconds: null,
  };
  const target = repositoryName.safeParse(repository);
  if (!target.success)
    throw new GitHubReadError("invalid-request", "metadata", requests, quota);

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
      signal,
    },
  });

  async function read<T>(
    step: Step,
    schema: z.ZodType<T>,
    route: string,
    params: Record<string, string> = {},
  ): Promise<T> {
    signal.throwIfAborted();
    if (requests > 0 && availableRequests(requests, quota.remaining) === 0) {
      const kind = quota.remaining === null ? "unknown-quota" : "quota";
      throw new GitHubReadError(kind, step, requests, quota);
    }
    requests++;
    const response = await api(route, { ...target.data, ...params }).catch(
      (error: unknown) => {
        signal.throwIfAborted();
        const parsed = httpError.safeParse(error);
        if (!parsed.success)
          throw new GitHubReadError("network", step, requests, quota);
        return parsed.data.response;
      },
    );
    signal.throwIfAborted();
    const { headers, status } = response;
    const data: unknown = response.data;
    quota = {
      remaining: secondsOrCount(headers["x-ratelimit-remaining"]),
      resetAtEpochSeconds: secondsOrCount(headers["x-ratelimit-reset"]),
      retryAfterSeconds: secondsOrCount(headers["retry-after"]),
    };
    if (status !== 200) {
      throw new GitHubReadError(
        failureKind(status, quota, data),
        step,
        requests,
        quota,
        status,
      );
    }
    const parsed = schema.safeParse(data);
    if (!parsed.success)
      throw new GitHubReadError("invalid-response", step, requests, quota);
    return parsed.data;
  }

  const info = await read("metadata", metadata, "GET /repos/{owner}/{repo}");
  const fullName = `${target.data.owner}/${target.data.repo}`;
  if (info.full_name.toLowerCase() !== fullName.toLowerCase()) {
    throw new GitHubReadError("invalid-response", "metadata", requests, quota);
  }

  const head = await read(
    "branch",
    branch,
    "GET /repos/{owner}/{repo}/branches/{branch}",
    {
      branch: info.default_branch,
    },
  );
  if (head.name !== info.default_branch) {
    throw new GitHubReadError("invalid-response", "branch", requests, quota);
  }

  // A branch may advance after this response. Only the pinned tree can describe this commit.
  const treeSha = head.commit.commit.tree.sha;
  const result = await read(
    "tree",
    recursiveTree,
    "GET /repos/{owner}/{repo}/git/trees/{tree_sha}",
    {
      tree_sha: treeSha,
      recursive: "1",
    },
  );
  if (result.sha !== treeSha) {
    throw new GitHubReadError("invalid-response", "tree", requests, quota);
  }
  return {
    revision: { repository: info.full_name, id: head.commit.sha },
    defaultBranch: info.default_branch,
    treeSha,
    entries: result.tree,
    treeTruncated: result.truncated,
    requests,
    quota,
    estimate: estimateContents(
      result.tree,
      result.truncated,
      availableRequests(requests, quota.remaining),
    ),
  };
}
