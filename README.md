# GitVerse

GitVerse will help developers answer one question about a public GitHub repository.

> If I change this file, which other files should I test?

**Status** — The repository contains the project plan and contribution guidelines. There is no runnable application yet. See [Progress](docs/PROGRESS.md) for the latest checks.

## A small example

Imagine that `main.ts` imports both `view.ts` and `store.ts`. Both files import `config.ts`, which also imports `store.ts`.

- **Code Earthquake** starts at `config.ts` and follows imports in reverse. It finds two direct dependents, `view.ts` and `store.ts`, and one indirect dependent, `main.ts`. The two paths to `main.ts` count once. The cycle back to `config.ts` adds nothing.
- **Code Journey** follows imports forward. One shortest route is `main.ts → view.ts → config.ts`.

These paths suggest where to test. An import alone cannot predict a runtime failure.

## Planned scope

Version 1 will offer a built-in demo and a browser-based explorer for public repositories. A 3D city, graph and list will share the same analysis. GitVerse will parse JavaScript, JSX, TypeScript and TSX without executing imported code. It will show other files structurally and flag incomplete results.

## Project guide

- [Product specification](docs/SPEC.md) describes the screens and analysis rules.
- [Engineering guide](docs/ENGINEERING.md) covers architecture, budgets and verification.
- [Roadmap](docs/ROADMAP.md) links to each daily task.
- [Contributing](CONTRIBUTING.md) explains how to make and review a change.

## License

[MIT](LICENSE) © 2026 Nikola Budalić.
