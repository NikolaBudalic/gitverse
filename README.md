# GitVerse

GitVerse will help developers answer one question about a public GitHub repository.

> If I change this file, which other files should I test?

**Status** — The 3D prototype opens an offline five-file example with a file inspector. It also renders 100, 1,000 or 5,000 generated files. A [GitHub adapter](docs/decisions/0002-public-revision-budget.md) can pin a public revision and estimate the cost of reading its sources. The home page uses the adapter to preview a public repository. Live source analysis is still planned. See [Progress](docs/PROGRESS.md) for the latest checks.

## Run locally

Use Node.js 26.15.1 LTS and pnpm 11.25.0. The runtime is pinned in `.node-version` and `package.json`. pnpm downloads the project runtime on the first install.

```sh
pnpm install --frozen-lockfile
pnpm verify
pnpm dev
```

`pnpm verify` checks formatting, runs type-aware lint and the TypeScript compiler, runs the Vitest suite, then builds `dist/`. Use `pnpm preview` to serve that build locally.

For the browser smoke test, run `pnpm exec playwright install --only-shell chromium` once after installing dependencies. Run `pnpm test:e2e` to rebuild the app and test it in headless Chromium. The test starts its own preview server on port 4173.

## Explore the prototype

Open the local URL printed by Vite. The home page illustrates three sample files. Select a file label to see its direct imports. The illustration needs no WebGL.

- **Explore Repository** accepts `NikolaBudalic/gitverse`, `github.com/NikolaBudalic/gitverse` or `https://github.com/NikolaBudalic/gitverse`. You can add `.git`, a trailing slash or both. Use the repository root without credentials, a branch path, a query or a fragment. The `/explore` page opens the default branch, counts source files and flags incomplete trees. It reads public metadata only. It does not download source files or build a city for that URL.
- **Try Demo** opens the built-in `demo/counter` project at `/demo` without contacting GitHub. The 3D renderer loads only when this view needs it. Use the GitVerse logo to go home.

**In the repository preview** — Open **Branch** to load the first page. Choose **Load more branches** if available, or press Escape to close the list. Select a branch and follow the **Commit** link to see the exact revision behind the counts. While a new selection loads, the last successful result is labelled **Previous preview**.

**Cancel** stops a pending read. **Retry** uses the same commit if the tree read was interrupted. Opening the list, switching branches and retrying all draw from the same [request budget](docs/decisions/0002-public-revision-budget.md).

**In the demo** — Click a building or choose a path in **File list**. For example, `config.ts` imports `store.ts` and is imported by `store.ts` and `view.ts`. The inspector shows direct relationships only. Press Escape or use the close button to clear the selection.

Use the revision selector to try `alias-v1` or `missing-v1`. The latter reports a partial result and shows the unresolved specifier on `missing.js`. Reloading the sample or changing datasets clears the selection. The numbered presets are generated performance fixtures. Return to **Demo** for file inspection.

Each building represents one synthetic file. The roof colour identifies the extension. Height increases logarithmically with the line count, and the footprint grows with the number of functions. Both have upper limits.

- Drag to orbit, right-drag to pan and scroll to zoom. On a touch screen, drag with one finger or pinch with two.
- Tab to the canvas and pan with the arrow keys. The camera buttons rotate, zoom and reset the view. Press `R` to reset from anywhere in the scene.
- Choose **File list** to read the same paths and counts in pages of 25. This view opens automatically if WebGL 2 is unavailable or the context is lost.

Run `pnpm benchmark` after installing Playwright Chromium to measure three camera sweeps per city size. See the [measurement method and results](docs/decisions/0003-instanced-city.md).

## A small example

Imagine that `main.ts` imports both `view.ts` and `store.ts`. Both files import `config.ts`, which also imports `store.ts`.

- **Code Earthquake** starts at `config.ts` and follows imports in reverse. It finds two direct dependents, `view.ts` and `store.ts`, and one indirect dependent, `main.ts`. The two paths to `main.ts` count once. The cycle back to `config.ts` adds nothing.
- **Code Journey** follows imports forward. One shortest route is `main.ts → view.ts → config.ts`.

These paths suggest where to test. An import alone cannot predict a runtime failure.

See the [demo design and budgets](docs/decisions/0004-demo-selection.md), [expected graph and sample files](tests/fixtures/README.md), and the [snapshot identity decision](docs/decisions/0001-snapshot-identity.md). Run `pnpm test src/domain src/demo` to check every file ordering.

## Planned scope

Version 1 will offer a built-in demo and a browser-based explorer for public repositories. A 3D city, graph and list will share the same analysis. GitVerse will parse JavaScript, JSX, TypeScript and TSX without executing imported code. It will show other files structurally and flag incomplete results.

## Project guide

- [Product specification](docs/SPEC.md) describes the screens and analysis rules.
- [Engineering guide](docs/ENGINEERING.md) covers architecture, budgets and verification.
- [Roadmap](docs/ROADMAP.md) links to each daily task.
- [Contributing](CONTRIBUTING.md) explains how to make and review a change.

## License

[MIT](LICENSE) © 2026 Nikola Budalić.
