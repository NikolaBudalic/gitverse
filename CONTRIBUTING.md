# Contributing to GitVerse

## Before editing

Read the [working agreement](AGENTS.md), [progress log](docs/PROGRESS.md) and the relevant [roadmap card](docs/ROADMAP.md). Check the [product specification](docs/SPEC.md) for expected behavior and the [engineering guide](docs/ENGINEERING.md) for constraints.

From the project root, confirm that Git is using the intended checkout and author.

```sh
git rev-parse --show-toplevel
git status --short --branch
git worktree list
git remote -v
git var GIT_AUTHOR_IDENT
```

Stop if the path, history, destination or pending changes are unexpected. Keep unrelated work intact. Use a scoped branch after the initial setup.

## Making a change

- Keep each change focused on one behavior. Use English for code, documentation and commit messages.
- Use small synthetic fixtures created in this repository. Keep credentials, private source and local configuration out of Git.
- For a bug fix, reproduce the failure and add a regression test. For graph changes, check edge direction, cycles, duplicate paths and incomplete input.
- Document any user-visible limitations and the checks you actually ran.

## Reviewing a change

For documentation, follow relative links, read the rendered text and check examples against the specification. For code, install with `pnpm install --frozen-lockfile` and run `pnpm verify`. To isolate a failure, run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` or `pnpm build` separately. Run `pnpm test:e2e` for the production browser check. See the [setup instructions](README.md#run-locally) for Chromium.

Stage only the intended paths, then review the index before committing.

```sh
git diff --cached --name-status
git diff --cached --check
git diff --cached
```

Installing dependencies sets up Husky in this checkout. The pre-commit hook checks formatting and lint on matching staged files without rewriting them. Fix any reported issues and stage the corrected paths again. The commit-msg hook checks Conventional Commits with commitlint. For example, `test(app): cover the empty state` describes a focused test change.

Pull requests to `main` run the full verification and browser check on Ubuntu with a frozen lockfile. CI also validates the commit messages in the pull request. Pushes to `main` repeat the build and tests.

Look for unintended files, secrets and changes outside the agreed scope. Record the result and remaining prerequisites in the [progress log](docs/PROGRESS.md) for a daily session. Keep remote operations separate from local commits.
