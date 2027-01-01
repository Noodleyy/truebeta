# Feature folders with one-way imports

The code in `src/` is grouped by feature, in five layers. A layer may only import from the layers below it, and a feature never imports from another feature. ESLint checks both.

| Layer | Holds |
| --- | --- |
| `app/` | Start-up, routes and the tab bar. The only place where features come together |
| `features/` | One folder per feature: home, plans, routine, session, history, progress, settings, install, shared |
| `domain-ui/` | Shared, and knows the terms of `GLOSSARY.md`, such as a Measure type or a Routine's icon |
| `ui/` | Shared, and knows none of those terms, such as a button, a card or a sheet |
| `data/` | Storage and rules. Knows no screens (ADR 0003) |

Three rules keep it small while the app grows:

- Code starts in one feature, and moves to a shared layer only when a second feature needs it.
- A feature gets subfolders only when it becomes hard to survey.
- Import files directly, without `index.ts` barrel files.

## Considered options

- **Atomic Design as folders** (atoms, molecules, organisms, templates, pages): sorts by size, so one feature is spread over five folders, and it says nothing about features that depend on each other, which was our real problem. Its author calls it a [mental model](https://atomicdesign.bradfrost.com/chapter-2/). It stays useful as a way of thinking inside `ui/`. Rejected as a folder structure.
- **Feature-Sliced Design**: the same idea with up to six standard layers and stricter rules. Too heavy for the current size. `domain-ui/` is close to its "entities" layer, so moving there later stays a small step. Reconsider when features need more and more of each other.
- **Keeping `screens/` and `ui/`**: worked for v0.1, but features borrowed code from each other and shared helpers ended up between the screens. Rejected.

The structure follows [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md), and the [Redux style guide](https://github.com/reduxjs/redux/blob/master/docs/style-guide/style-guide.md) recommends feature folders too. React itself has no opinion on it.
