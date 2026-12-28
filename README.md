# GitVerse

GitVerse will help developers answer one question about a public GitHub repository.

> If I change this file, which other files should I test?

**Status** — The React shell is runnable. A [GitHub adapter](docs/decisions/0002-public-revision-budget.md) can pin a public revision and estimate the cost of reading its sources. The browser interface does not yet call the adapter or analyze repositories. See [Progress](docs/PROGRESS.md) for the latest checks.

## Run locally

Use Node.js 26.15.1 LTS and pnpm 11.25.0. The runtime is pinned in `.node-version` and `package.json`. pnpm downloads the project runtime on the first install.

```sh
pnpm install --frozen-lockfile
pnpm verify
pnpm dev
```

`pnpm verify` checks formatting, runs type-aware lint and the TypeScript compiler, runs the Vitest suite, then builds `dist/`. Use `pnpm preview` to serve that build locally.

For the browser smoke test, run `pnpm exec playwright install --only-shell chromium` once after installing dependencies. Run `pnpm test:e2e` to rebuild the app and test it in headless Chromium. The test starts its own preview server on port 4173.

For interactive development, open the local URL printed by Vite. The page shows the GitVerse wordmark and a link to this repository.

## A small example

Imagine that `main.ts` imports both `view.ts` and `store.ts`. Both files import `config.ts`, which also imports `store.ts`.

- **Code Earthquake** starts at `config.ts` and follows imports in reverse. It finds two direct dependents, `view.ts` and `store.ts`, and one indirect dependent, `main.ts`. The two paths to `main.ts` count once. The cycle back to `config.ts` adds nothing.
- **Code Journey** follows imports forward. One shortest route is `main.ts → view.ts → config.ts`.

These paths suggest where to test. An import alone cannot predict a runtime failure.

See the [expected graph and sample files](tests/fixtures/README.md) and the [snapshot identity decision](docs/decisions/0001-snapshot-identity.md). Run `pnpm test src/domain` to check every file ordering.

## Planned scope

Version 1 will offer a built-in demo and a browser-based explorer for public repositories. A 3D city, graph and list will share the same analysis. GitVerse will parse JavaScript, JSX, TypeScript and TSX without executing imported code. It will show other files structurally and flag incomplete results.

## Project guide

- [Product specification](docs/SPEC.md) describes the screens and analysis rules.
- [Engineering guide](docs/ENGINEERING.md) covers architecture, budgets and verification.
- [Roadmap](docs/ROADMAP.md) links to each daily task.
- [Contributing](CONTRIBUTING.md) explains how to make and review a change.

## License

[MIT](LICENSE) © 2026 Nikola Budalić.
