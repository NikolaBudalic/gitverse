# Day 30 • Load a bounded first-parent timeline

Astra xHigh · 3–4 hours · manual start

**Entry** — Day 29 accepted, checks recorded and integrated locally. Resume unfinished work first.

## Task

Design a chain ending at the pinned SHA, up to 30 revisions. Validate parent links and changed-file completeness. Store immutable deltas or explicit gaps.

## Acceptance

Fixtures cover a merge, zero commits, one commit, missing parent and incomplete diff. Never interpolate across an unknown revision.

## Proposed local commits

- `feat(history): load a bounded first-parent timeline`
- `test(history): handle gaps merges and shallow data`

## Paste into Codex

> Start only GitVerse day 30. Read AGENTS.md, docs/PROGRESS.md and docs/daily/day-30.md before writing. Verify the isolated repository boundary and prerequisites. Implement the card, focusing on load a bounded first-parent timeline. Run its acceptance checks and applicable quality gates, review the staged diff and update progress. I authorize scoped local commits for verified work today. No remote creation, push, merge, tag or deployment. Stop after this card. Explain the result, checks, gaps and one concept I should learn in Serbian.
