# Agent docs

This index is the only agent doc you always read. Each entry names a doc and the condition for opening it. Open a doc when its condition matches your task, and skip the rest.

| Doc                                                      | Open it when                                                                                                                                                                 |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`sfera-spec.md`](./sfera-spec.md)                       | You touch the SFERA XSD files, or you write documentation, comments or messages that describe SFERA.                                                                         |
| [`issue-tracker.md`](./issue-tracker.md)                 | You read, create, link or close an issue, or a skill says "issue tracker", "ticket" or "spec". Issues live in GitHub Issues on `smallTrogdor/sfex`.                          |
| [`triage-labels.md`](./triage-labels.md)                 | You apply or read a triage label. The repo uses the five default labels.                                                                                                     |
| [`domain.md`](./domain.md)                               | You explore the codebase, name a domain concept, or make a decision that an ADR may cover. The layout is multi-context: `GLOSSARY-MAP.md` at the root points to one glossary per component.                                                     |
| [`frontend-architecture.md`](./frontend-architecture.md) | You create, change, or review frontend source, tests, routes, providers, dependencies, architecture checks, or client CI. Read it before choosing file placement or imports. |
| [`lint-architecture.md`](./lint-architecture.md)         | You create, change, or review lint source, tests, dependencies, architecture checks, or lint CI. Read it before choosing file placement or imports.                          |

## Adding a doc

- Put one topic in one file in this directory.
- Add one row here with the condition for opening it.
- Keep `AGENTS.md` at one sentence. New guidance goes in a doc, not there.
- If a doc grows past one topic, split it and link the parts from that doc, not from this index.
