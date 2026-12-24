# Day 12 • Budget and cancel source requests

Astra xHigh · 3–4 hours · manual start

**Entry** — Day 11 accepted, checks recorded and integrated locally. Resume unfinished work first.

## Task

Deduplicate identical blobs, cap concurrent requests and total bytes. Keep separate counts for eligible and parsed source. Offer a folder subset when over budget.

## Acceptance

Mock rate exhaustion mid-load. No request starts after cancellation. Partial results remain navigable and clearly labeled.

## Proposed local commits

- `feat(loader): budget and cancel source requests`
- `test(loader): cover timeouts and incomplete snapshots`

## Paste into Codex

> Start only GitVerse day 12. Read AGENTS.md, docs/PROGRESS.md and docs/daily/day-12.md before writing. Verify the isolated repository boundary and prerequisites. Implement the card, focusing on budget and cancel source requests. Run its acceptance checks and applicable quality gates, review the staged diff and update progress. I authorize scoped local commits for verified work today. No remote creation, push, merge, tag or deployment. Stop after this card. Explain the result, checks, gaps and one concept I should learn in Serbian.
