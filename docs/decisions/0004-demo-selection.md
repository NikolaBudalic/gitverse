# 0004 · Keep file selection local to a loaded sample

## Decision

The app opens the synthetic `demo/counter` project at `core-v1`. Two other revisions exercise a resolved alias and a missing import. The generated benchmark cities stay available as a separate dataset. They have no repository snapshot or import graph.

- [The shared example](../../src/demo/repository.ts) supplies source strings, annotated function counts and imports. Tests check those annotations against TypeScript in memory. The browser never executes the strings.
- [The loader](../../src/demo/load.ts) constructs an [immutable snapshot](0001-snapshot-identity.md) and joins its sorted paths to the source metrics by exact path. Physical lines include blanks and exclude the phantom line at the end. Only the snapshot and display dimensions and counts reach the UI. The five original lots keep their positions when either sixth file is added.
- [The picking handler](../../src/scene/usePicking.ts) translates the raycast instance index through the buildings array **for that draw**. Only the resulting path crosses back to React. Persisting an instance number would select `alias.js` in place of `config.ts` after switching to `alias-v1`.
- [The screen](../../src/app/App.tsx) owns the project and path together. Every synchronous load creates a fresh project object, including a reload of the same revision. A load atomically clears the path. Handlers from an older project cannot update the new one. Switching views keeps the same project. The inspector resolves incoming and outgoing edges directly and keeps unresolved specifiers separate.

This screen uses local React state. Revisit shared selection when multiple workspaces or URL history need it. An asynchronous loader must also cancel superseded work and check generation identity before accepting results.

## Boundaries and budgets

The domain and demo loader have no browser or renderer imports. The scene receives geometry and callbacks through props. Lint checks these import directions. Keeping a single synthetic fixture under `src/demo` avoids shipping code from `tests` or maintaining two copies.

The demo makes **zero GitHub requests**. The independent [public import adapter](0002-public-revision-budget.md) estimates reads after pinning a revision. Its three metadata requests leave at most 32 more under the 35-request cap. The remaining quota must also allow a reserve of 10. Under the proposed download policy, cap concurrent reads at three and enforce 256 KiB per source and 8 MiB overall. A truncated tree, missing size or insufficient budget prevents an all-files estimate. The demo does not download sources.

The [rendering baseline](0003-instanced-city.md) remains one instanced draw and one ground draw. The sample adds at most six projected path labels. A shader uniform marks the selected building and lot in amber. The numbered presets omit labels and picking. The small fixture uses a fixed layout and a shorter height scale for legibility. Use a general layout before enabling real repositories and revisit picking costs before enabling thousands of interactive buildings.

## Evidence

[Playwright](../../tests/e2e/demo.spec.ts) hits all five buildings at known screen positions, reads the inspector, compares the same roof before and after a reload and selects `config.ts` again after an insertion changes its index. The suite also covers Escape, drag, keyboard selection, a 320 px viewport, a missing target and offline use without WebGL.

In a separate production check on Windows 11 with Chrome 159.0.8154.113 at 1440 × 900, 20 alternating clicks on `store.ts` and `config.ts` took 9.3–31.5 ms (nearest-rank p95 30.4 ms). We timed from pointer release on the canvas to the first animation callback after the instanced draw with the updated inspector present. This approximates visible response against the 150 ms target. It excludes display hardware latency. Ten further reloads alternating core and alias left one canvas, zero workers and no selected path.

Independent review exposed a retained picking handler when moving from Demo to 5,000 files. In Chrome, a click and wheel gesture triggered four calls to the 5,000-instance raycast. The revised handler only attaches to a loaded sample and casts once on a valid release. The same check then produced zero calls in the generated city. Moving more than four CSS pixels cancels the press, even on return to the starting point. A new load discards a pending press. On small screens the file list scrolls separately above the details panel so keyboard focus stays visible.

Rerunning `pnpm benchmark` on the same Intel Arc 140T with Chromium 161.0.8219.4 at 1440 × 900 and DPR 1 produced two calls per frame in all nine sweeps. Median frame intervals were 16.7 ms for all sizes. Median p95 was 16.7 ms at 100 and 1,000 files and 16.8 ms at 5,000 files, matching the day 06 baseline. These results describe this hardware and browser only.
