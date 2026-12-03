## Problem Statement

Callers of lint that need to reason about which root elements lint will treat as a SFERA file have no way to ask lint for that list. Today the set of accepted roots is a private constant inside lint. The upcoming generic SFERA editor must mirror this decision when it opens an existing file and when it offers the user a root to start a new file from. Without a shared source, lint and the editor would hold two independent copies of the same list, and the two copies would drift the next time the accepted-root policy changes.

## Solution

Lint exposes its accepted roots as part of its public contract. One caller gets the list from lint and asks whether a given root name is accepted, instead of carrying its own copy. The list and the yes/no answer are the same ones lint already uses internally when it produces an accepted-root diagnostic, so adding, removing, or renaming an accepted root in lint takes effect for every caller at once.

## User Stories

1. As a lint consumer, I want to read lint's accepted root names, so that I can show them to a user without duplicating the list.
2. As a lint consumer, I want to ask lint whether a root name is accepted, so that I can decide whether to pass a document to lint at all.
3. As a lint consumer, I want the accepted root names in a stable iteration order, so that I can present them to the user without re-sorting.
4. As a lint consumer, I want the accepted root names as plain strings, so that I can display them, compare them, and use them as map keys without wrapping them.
5. As a lint consumer, I want the exported list to be read-only, so that I cannot accidentally mutate lint's internal policy.
6. As a lint maintainer, I want the exported list and the list used by the accepted-root check to be the same source, so that no future change can update one and forget the other.
7. As a lint maintainer, I want a regression test that pins the current accepted roots, so that an unintended addition or removal fails loudly.
8. As a lint maintainer, I want the public contract documented in lint's own terms, using the glossary term accepted root, so that consumers read the same definition the check applies.

## Implementation Decisions

- Add the accepted roots and an `isAcceptedRoot` predicate to the lint package's public entry point, alongside the existing `lint` function and diagnostic types. Do not introduce a new package or a new submodule.
- The exported value lists the accepted root element names as the lint glossary defines them. The list contains exactly the names already enforced by the accepted-root check: the six SFERA message elements, the three bare profile roots, the ground-to-board event payload, and Related Train Information. No name is added or removed as part of this change.
- The list is iterable in insertion order and typed so that callers cannot mutate it. The membership predicate accepts any string and narrows to the accepted-root type when it returns true.
- The accepted-root check inside lint reads from the same internal data that the public exports expose. Drift between the two is impossible by construction, not by convention.
- Accepted-root names have no namespace. The glossary already notes that the SFERA XSD has no target namespace; this contract repeats that assumption rather than introducing a namespace-aware shape.
- No change to the diagnostic payloads, the engine, the schema hints, or any other lint behavior. Existing callers continue to work unchanged.

## Testing Decisions

- Test observable behavior at lint's public entry point, not private module internals. A good test here reads only the exported symbols and the existing diagnostic outputs.
- Add a contract test that pins the exact set of names exposed as accepted roots. The test fails whenever a name is added, removed, or renamed, forcing a deliberate update of the public contract.
- Add a membership test that confirms the predicate returns true for each listed name and false for a representative selection of rejected roots, including a well-formed XML root that is not SFERA and a name that differs only in casing.
- Add an alignment test that gives lint one document per accepted root and confirms no accepted-root diagnostic appears, and one document with a non-accepted root and confirms the diagnostic does appear. This locks the two halves of the contract together.
- Prior art: the existing lint tests exercise the `lint` function through its public API with hand-crafted documents and assert on the returned diagnostics. Follow that style.

## Out of Scope

- Any change to which root elements are accepted. The set stays exactly as it is today.
- Any schema-query capability such as allowed children, required children, or attribute lists. Those belong to a separate future capability.
- Any change to the diagnostic shapes, the engine, or the hint text.
- Namespace-aware roots. If SFERA ever adopts a target namespace, that is a separate change to lint's contract and its glossary.
- Exposing the internal engine, the libxml2-wasm wrapper, or any schema metadata through the public entry point.

## Further Notes

The glossary term is accepted root. Use it in code comments, test names, and any new documentation. Do not drift to synonyms the glossary avoids, such as valid root or top-level element.

This change unblocks the generic SFERA editor, which needs an authoritative list for its open guard and its new-document picker. The editor spec declares this change as a blocker.
