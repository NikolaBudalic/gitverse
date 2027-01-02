# 0002 · Pin the tree before estimating source reads

## Decision

[The GitHub adapter](../../src/adapters/github/resolve.ts) takes an owner and repository name. Its default transport makes anonymous GET requests through Octokit. Tests inject a transport that returns synthetic HTTP responses. The adapter uses fixed GitHub routes, omits credentials, rejects redirects and checks each response with Zod.

1. Read [repository metadata](https://docs.github.com/en/rest/repos/repos#get-a-repository) and require a public repository matching the requested name.
2. Read the [selected branch](https://docs.github.com/en/rest/branches/branches#get-a-branch) once, starting with the default. Keep its commit SHA as the revision ID and the commit's root tree SHA as the lookup key.
3. Read the [recursive tree](https://docs.github.com/en/rest/git/trees#get-a-tree) by that tree SHA and require a matching response. Return the tree, truncation flag, quota and estimate. Stop before reading any file contents.

A second lookup by branch name could mix revisions after a push. Fetching a separate commit would take another request. Revisit the three-call approach if the branch response stops including the root tree SHA.

## Budget

Only regular and executable JS, JSX, TS and TSX files are candidates. Multiple paths with the same blob SHA cost one request and one copy of the bytes. The estimate covers decoded file sizes. It excludes directories, submodules, symbolic links, non-source formats and HTTP overhead.

The available count is the smaller of 35 minus calls already made and the [reported remaining quota](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) minus a reserve of 10, floored at zero. The initial metadata response supplies the first quota reading. Missing or malformed remaining counts stop further requests. A rate response stops the attempt without retry. Reset times use Unix seconds and retry delays use seconds.

A truncated tree gives a lower bound for the visible subset. Truncation, unknown sizes, a source over 256 KiB, more than 8 MiB in total or insufficient requests prevent an all-files estimate from passing. A positive estimate never starts a download.

## Interactive previews

The first preview normally takes three requests. Opening the picker loads one [page of up to 30 branch names](https://docs.github.com/en/rest/branches/branches?apiVersion=2026-03-10#list-branches). Use the [pagination header](https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api) only to detect another page. Increment the page number on the fixed route when the user asks for more. Keep the default branch first and suppress duplicates across pages. An empty repository can advertise a missing default branch. If the reported size is zero and that branch returns 404, check for an empty branch list before reporting an empty repository.

Each switch normally costs two requests because the reader retains validated repository metadata. A failed or cancelled tree read keeps the commit and root tree for a one-request retry. Selecting a different branch discards that pin. Count every issued request, including cancelled ones, against the same import budget.

The [preview hook](../../src/features/explorer/useRepository.ts) uses TanStack Query for cancellation and pagination. It adds a dependency to the lazy preview bundle and keeps the cache local to one import. Each selection has a distinct query key, even when returning to a previously selected branch. Disable background refresh and automatic retries to keep requests predictable. Revisit cache lifetime if a future screen needs to share a revision.

## Observed public budget

On 2026-12-28 at 12:04 UTC, the adapter inspected [NikolaBudalic/gitverse at 8587809](https://github.com/NikolaBudalic/gitverse/commit/8587809b1e7340bbe8ad548cb0453e6fdc943f74) on `main` using GitHub REST API version `2026-03-10`. The root tree was `b49e3c425ab5e4e9adec1f2f604eef596fd43e1f`.

| Read           | HTTP status | Remaining out of 60 |
| -------------- | ----------: | ------------------: |
| Repository     |         200 |                  59 |
| Default branch |         200 |                  58 |
| Recursive tree |         200 |                  57 |

The complete tree had 94 entries, including 82 regular files. The 14 source paths mapped to 14 distinct blobs totaling 19,228 bytes. The import had room for 32 more requests. Reading those blobs would have taken an estimated 14 additional requests, bringing the total to 17. Actual content requests were zero.

Run `pnpm test src/adapters/github` to exercise the same boundaries offline. The measurement describes that revision and quota window only.
