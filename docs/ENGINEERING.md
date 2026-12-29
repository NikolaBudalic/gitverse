# Engineering and release guide

## Boundaries

One Vite SPA with strict TypeScript. src/app composes screens. src/features owns home, explorer, timeline, settings and exports. src/domain owns pure snapshot, graph, impact, metrics, history and layout logic. src/adapters owns GitHub, validation and browser storage. src/workers adapts parsing and layout jobs. src/scene owns geometry and camera. src/ui owns presentational controls. src/demo owns the shared offline example and its loader. tests/fixtures documents the synthetic cases. tests/e2e holds browser flows. Create directories only as needed. Domain never imports React, storage, network or Three. Validate boundaries with lint rules and optionally Dependency Cruiser.

Data path • validated address → revision → bounded tree → selected blobs → worker → immutable analysis → layout → city, list, graph and dashboard. Assign a generation ID to each load. Abort the previous load and ignore stale worker replies. Keep camera and frame state outside React rerenders. Dispose geometries, materials, listeners, animation loops and workers. Reuse instance buffers. No per-frame graph rebuilds.

Start with React 19, React DOM 19, React Three Fiber 9 and compatible Three/Drei. Verify supported patch versions and tooling before pinning them on day 02 and day 06. Use pnpm, an active Node LTS, strict/noUncheckedIndexedAccess/exactOptionalPropertyTypes. Add Tailwind and selected shadcn/ui controls for the interface. Prefer built-in CSS transitions. Use Zustand for shared selection, TanStack Query for remote state, Octokit for public reads and Zod at boundaries when those modules land. Keep a single owner for each piece of data. Add Motion, Graphology or Knip only for an identified need. Document important choices in docs/decisions with alternatives, cost, evidence and reversal criteria.

## Operating budget

Proposed defaults, tune from measured runs. Unauthenticated GitHub REST reads normally share 60 requests/hour per IP. Read remaining and reset headers. Reserve 10 requests, permit at most 35 per import and 3 in flight, stop on rate responses. Example with 60 remaining and 4 metadata calls leaves at most 31 further calls within this import. Deduplicate blob hashes, fetch prioritized source only on consent if over budget, use cache and request history separately on demand. Never promise 30 complete graphs. No covert token, quota evasion or remote code execution. Use a 256 KiB per-source and 8 MiB aggregate decoded input budget, group above 1000 nodes, cap visible detail at 5000. Explain omissions and support smaller subsets. No arbitrary URL fetches, source logging, external config loading or evaluation. Cache only derived results locally with clear controls.

Official references for implementation checks

- [GitHub request limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- [Git trees](https://docs.github.com/en/rest/git/trees)
- [React Three Fiber introduction](https://r3f.docs.pmnd.rs/getting-started/introduction)
- [Codex project instructions](https://developers.openai.com/codex/guides/agents-md/)

## Quality contract

Use English names, single-purpose modules, explicit return contracts at boundaries, unknown plus narrowing, exhaustive states, immutable snapshots and deterministic ordering. No unjustified casts, any, ts-ignore, secrets, dead code, premature abstractions or silent catch. Explain why in comments. Pair each functional change with a relevant test. Prefer behavior assertions to fragile pixel snapshots. Avoid generated test counts as quality measures.

Day 01 uses manual file and Git checks. Day 02 defines pnpm verify for formatting, lint, typecheck and build. Day 03 adds unit and component tests and a separate pnpm test:e2e for browser flows. Run targeted tests per commit, verify daily and smoke relevant visual changes. CI repeats with frozen install. PR review checks architecture, keyboard access, data accuracy, performance and regressions. A green local check never substitutes for hosted CI. Keep first setup and subsequent workflows compatible with Windows and Linux.

Performance goals to validate on named hardware • 1000 buildings at 1440×900 with p95 frame time at most 33 ms during a 10-second orbit after warm-up. Run three times, compare medians. Target a visible selection response under 150 ms. No growing live scene or worker counts after ten reloads. Record browser, GPU, resolution and pixel ratio. Reduce labels and effects before reducing correctness. If unavailable, report unmeasured.

Release gates • core fixture passes, authorized live public GitVerse import tested, full tests and build green, mobile and keyboard flows verified, no unresolved critical risks, README includes limitations, clean clone starts, preview deep links and rollback tested. A missed gate extends the schedule. Prepare MIT attribution and dependency notices. For approved delivery verify the new destination, push the scoped branch, review CI, preserve commit history when merging to main and verify the resulting revision. Never publish a release or deploy without authorization. Rollback via approved revert and prior known-good deployment. No history rewriting.
