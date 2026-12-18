# Checks do not use the engine

Lint is about to get domain rules, starting with issue #42, and several of them compare documents across a document set. Before that, all of lint lived in six flat files, and `src/lint.ts` held the public types, the accepted-root check, the conversion of engine output into diagnostics and the order of the checks. We decided to split the package into modules the way the client splits its workspace, and to keep every check away from the engine.

The modules are `shell`, one module per check under `check/`, `engine`, `model` and `util`. The shell is the only module that calls both the engine and the checks. A check is a pure function: it takes what the engine found, as plain types from `model`, and returns diagnostics. A check imports no other check. The engine translates the output of `libxml2-wasm` into the types in `model`. `docs/agents/lint-architecture.md` holds the full import rules.

Domain rules follow the same rule. While a document is parsed, the engine extracts the facts that the domain rules need into plain types in `model`, each fact with its line. Examples are the id and version of each SegmentProfile, each SegmentProfileReference, each `TP_ID` and each physical signal id. A domain rule receives the facts of the whole Journey file set and returns diagnostics. It never queries the XML tree.

## Considered options

- Mirror the client's folder names: `feat`, `data-access` and `domain`. We rejected them because "domain rule" is a lint glossary term for a kind of check, and a `domain/` folder would invite agents to put domain rules there. The names `check` and `engine` are the words that the README and the ADRs already use.
- Let a domain rule query the tree through an interface in `model` that the engine implements on the live libxml2 document. Each rule would write its own XPath. We rejected it for three reasons. A unit test of a rule would need the real engine, because a fake tree would have to evaluate XPath. The engine would have to keep every document of the set in memory until the rules finish. The rules would depend on the engine's query language.
- Keep the flat layout and add a file per domain rule. We rejected it because nothing would stop a rule from calling the engine or another rule, and the client already shows how to enforce boundaries.

## Consequences

- A unit test of a check builds its input by hand and runs without WebAssembly. A test of the extraction sits next to the engine and turns an XML fixture into facts. The black-box tests in `test/` check that the two fit through `lint()`.
- The extraction grows with each domain rule that needs a new fact. The extraction is one place in the engine, and the fact types are SFERA terms from the root glossary.
- A rule test can pass with facts that the engine never produces, such as a missing value where the engine gives an empty string. The black-box tests catch that.
- The engine still releases each document before `runEngine` returns, so the memory of a lint run does not grow with the size of the document set.
- Sheriff and a source policy in `lint/architecture/` enforce the boundaries. `docs/agents/lint-architecture-enforcement.md` describes the checks and their limits.
