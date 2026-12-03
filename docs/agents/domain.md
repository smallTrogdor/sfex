# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`GLOSSARY-MAP.md`** at the repo root. It lists one context per component of the monorepo and points to that component's `GLOSSARY.md`. Read each glossary relevant to the topic.
- **`docs/adr/`** for decisions that affect the whole repo, and **`<component>/docs/adr/`** for decisions inside one component. Read the ADRs that touch the area you're about to work in.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

```
/
├── GLOSSARY-MAP.md                   ← points to the glossaries, defines no terms
├── docs/adr/                         ← repo-wide decisions
├── lint/
│   ├── GLOSSARY.md
│   └── docs/adr/                     ← decisions inside the lint component
└── client/
    ├── GLOSSARY.md
    └── docs/adr/
```

A component gets its `GLOSSARY.md` and its row in the map when its first term is resolved.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders), but worth reopening because…_
