# 0001 · Identify files by repository-relative path

## Decision

Within a repository, a file ID is its exact path with Git's case and slash separators. The revision identifies which version of the repository the snapshot describes. Use the repository, pinned revision and file ID together when comparing results from different snapshots.

Input files contain analysis results. A parsed file lists resolved local target paths and unresolved import specifiers separately. Every known target must be present, even when its own analysis failed or was skipped. Include known files outside the selected analysis scope as skipped. Mark a truncated tree explicitly. Coverage describes the supplied revision and is complete only when the tree is complete, every known file was parsed and no imports remain unresolved.

## Consequences

- Sorting by UTF-16 code units gives the same order across hosts. Array positions would change after a shuffle or insertion. A content-based ID would collapse distinct paths with identical contents.
- Each importer has one edge per distinct local target. Unresolved entries count occurrences and never create file IDs. A file with unknown size keeps `null`, distinct from zero bytes.
- The constructor copies and freezes plain records and arrays. This costs a new allocation for each record but prevents mutations through shared references. No source text or mutable lookup table is retained.
- A rename changes the ID. Revisit this rule if history needs to follow renames across revisions with verified evidence.

The [snapshot tests](../../src/domain/snapshot.test.ts) cover order, name collisions, immutability and incomplete analysis.
