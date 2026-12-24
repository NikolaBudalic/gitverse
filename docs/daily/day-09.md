# Day 09 • Normalize github repository addresses

Astra High · 3–4 hours · manual start

**Entry** — Day 08 accepted, checks recorded and integrated locally. Resume unfinished work first.

## Task

Accept owner/repo, github.com/owner/repo and HTTPS URLs. Normalize optional .git and trailing slash. Build requests only from validated segments.

## Acceptance

Reject lookalike hosts, credentials, traversal, extra path segments and unsafe schemes. All three accepted formats resolve identically.

## Proposed local commits

- `feat(import): normalize GitHub repository addresses`
- `test(import): cover invalid hosts and ambiguous paths`

## Paste into Codex

> Start only GitVerse day 09. Read AGENTS.md, docs/PROGRESS.md and docs/daily/day-09.md before writing. Verify the isolated repository boundary and prerequisites. Implement the card, focusing on normalize GitHub repository addresses. Run its acceptance checks and applicable quality gates, review the staged diff and update progress. I authorize scoped local commits for verified work today. No remote creation, push, merge, tag or deployment. Stop after this card. Explain the result, checks, gaps and one concept I should learn in Serbian.
