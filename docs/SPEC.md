# GitVerse • v1 product contract

Explore your code. Understand your universe.

Public, English, MIT, dark theme. No login, private repository access, AI service or backend credential in v1. The first useful question is “If I change this file, which other files should I test?” Follow that answer with a path explaining why.

## Screens and flows

- Home / • wordmark, Docs and GitHub links, short purpose, URL form, Explore Repository and Try Demo. Lightweight interactive city preview, static equivalent on reduced motion or unavailable graphics. Show recent projects only if enabled. Optional stars from already loaded metadata. Demo is a deterministic self-contained fictional project. Use a GitVerse self-analysis link once public.
- Explorer /explore • validate owner, repository and ref, resolve a commit, show progress and cancel. Pick a folder if the budget cannot cover all sources. Replace loading with a city or a text fallback. Distinguish denied access, no data, missing revision, network failure, partial results, quota and retry time. Preserve the last good view.
- Workspace • header with repository, branch, short SHA, coverage and search. Top left City / Graph / Dashboard. Middle canvas with unobtrusive legend, orientation and reset. Right inspector with General, Dependencies, Code and History. Timeline below. Settings and Share as dialogs. Use URL state for stable selection, revision and view. Browser Back returns to prior meaningful state.
- Dashboard • show scope before totals, languages by file count, parsed lines, functions, classes, cycles, largest and most connected modules. Each insight names its metric and links to evidence. Never infer correctness or developer skill from size.
- Docs /docs • import guide, example, legend, keyboard controls, privacy, metric definitions and caveats. No link to a nonexistent deployment.

## Visual decisions

Graphite #0B0D14, surface #151824, border #32374B, foreground #F4F5FC, secondary #B5BCD1. Violet #AC91FF for actions with dark ink, cyan #59D9EA for routes, amber #FFC464 for selection, coral #FF827D for direct and peach #FFBA86 for indirect effects. Check contrast on the actual background. Use system UI sans and monospace paths. Spacing increments 4 and 8 px, control heights at least 44 px, panels with 12 px corners. Limit glow to focus and active paths. Text and shape accompany color.

At 1280 px use a 56 px header, 320 px inspector and 72 px timeline. Under 1024 px use a dismissible overlay. Under 768 px use a bottom sheet, compact controls and tap targets. A drag rotates, secondary drag pans, wheel zooms. Click selects, double-click or F focuses, R resets, Esc dismisses. Offer corresponding buttons, accessible list, pinch zoom and no hover-only functionality. Ignore shortcuts in inputs. Use 150–220 ms panel transitions, 350–600 ms focus travel, instant movement on reduced motion. Secondary menu and minimap only after core controls work.

## Analysis semantics

Files are buildings, modules are islands. Physical line count drives capped logarithmic height, function count controls bounded width. Unknowns use neutral placeholders. Show overview, isolated district and focused file. Keep coordinates stable across metric switches. Language and complexity legends always display the selected measure.

For a parsed function start at 1, add one per if, loop, non-default case, catch, ternary and short-circuit operator (&&, ||, ??). Count nested functions separately. Show file maximum, N/A for no measured functions. Proposed display bands 1–5, 6–10, 11–20, 21–40, 41+. These thresholds are project choices. Lines exclude a phantom trailing newline, empty file has zero. Show blank lines separately.

Parse JS, JSX, TS, TSX, show JSON metadata and other files structurally. Keep explicit parsed, skipped, failed and unresolved counts. Unknown results are not zero. Label a truncated tree separately. A graph edge A → B means A imports B. Code Journey follows imports by breadth-first search. Impact traverses the reverse graph, excludes the root, counts unique direct then unique indirect dependents. Use known affected files divided by all known local files except the selected file, indicating partial results and N/A for an empty denominator. Code Earthquake animates these layers without changing source or claiming runtime failure.

Acceptance fixture • main.ts imports view.ts and store.ts. Both import config.ts. config.ts imports store.ts. lonely.ts has no imports. Expected config impact has two direct files and one indirect file, main.ts. The affected share is 3 of 4. The cycle contains store.ts and config.ts. A two-edge journey from main.ts reaches config.ts. No route reaches lonely.ts. Keep invalid and alias cases in separate variants.

Time Machine • last 30 verified first-parent revisions at most. Explain gaps, display structural changes only when the historical graph is unknown. Disable impact for unavailable revisions. Keep a return-to-latest button. Exports include PNG, share link and JSON with coverage and revision. A link reloads public data and may need a fresh request budget.

## After v1

v1.1 • local folder and ZIP, activity, contributors, full file history, CSV, PDF, SVG, richer search and comparison. Explore private OAuth only after a security review. v2 • GitHub Profile Universe, Galaxy View, First Person, underground and alternate themes, Code DNA, challenges, more language parsers, optional AI explanations with consent and video export. Track each as a separate decision. Never postpone accuracy fixes in favor of effects.
