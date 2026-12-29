# Counter fixture

[The in-memory repository](../../src/demo/repository.ts) supplies synthetic source strings and hand-authored function counts and import results. All paths are relative to the root of `demo/counter`. The tests use TypeScript with an in-memory file host to check the annotations. The application does not parse or execute these files.

## Expected graph for `core-v1`

Each row lists a file and the local files it imports. Edges point from importer to target.

| File        | Local targets         |
| ----------- | --------------------- |
| `config.ts` | `store.ts`            |
| `lonely.ts` | None                  |
| `main.ts`   | `store.ts`, `view.ts` |
| `store.ts`  | `config.ts`           |
| `view.ts`   | `config.ts`           |

The cycle is `config.ts → store.ts → config.ts`. The two shortest paths from `main.ts` to `config.ts` go through `store.ts` and `view.ts`. No other file reaches `lonely.ts`, and it imports nothing.

For later impact tests, following the edges in reverse from `config.ts` should find `view.ts` and `store.ts` directly, then `main.ts` once. Exclude `config.ts` when the cycle returns to it. That gives **3 of 4** other files.

## Independent variants

Both variants keep the five core files and all five original edges.

- `alias-v1` adds `alias.js`. The virtual root is `/`, so the mapping `@/* → ./*` resolves `@/config` to `config.ts`. The only added edge is `alias.js → config.ts`.
- `missing-v1` adds `missing.js` with an import of `./absent`. It contributes one unresolved import and no edge. No placeholder file is created.

| Revision     | Known files | Parsed | Edges | Unresolved | Complete | File orders |
| ------------ | ----------: | -----: | ----: | ---------: | -------- | ----------: |
| `core-v1`    |           5 |      5 |     5 |          0 | Yes      |         120 |
| `alias-v1`   |           6 |      6 |     6 |          0 | Yes      |         720 |
| `missing-v1` |           6 |      6 |     5 |          1 | No       |         720 |

All three trees are untruncated, with zero skipped files and zero parse failures. Each ordering must produce the same serialized snapshot for its revision. Run `pnpm test src/domain src/demo` to check the model and these fixtures.
