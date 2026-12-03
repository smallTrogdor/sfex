# libxml2 as the validation engine

Lint needs an XSD validator that runs in the browser and in Node without a server. We chose libxml2, compiled to WebAssembly and published as the npm package `libxml2-wasm`. It reads the SFERA XSD text as UIC publishes it, so the XSD is never converted into another form. It was the fastest candidate, and it keeps the parsed tree, which domain rules can query later. The measurements are in `docs/research/lint-engine.md`.

## Considered options

- `xerces-wasm` reports every error and gives a column. We rejected it because it took three times as long on a 5.9 MB file, gives no element path, keeps no tree, and its first release was in April 2026 with one maintainer.
- `xmllint-wasm` wraps the same libxml2 as a command line tool. We rejected it because it compiles the schema again on every call and returns only a line number parsed from printed text.
- Python `xmlschema` on Pyodide and Xerces-J are the only XSD 1.1 validators that can reach a browser. We rejected them because they need a Python or Java runtime of several megabytes.
- A validator generated from the XSD at build time. We rejected it because nobody maintains such a generator, and a generated form of the XSD may count as a modified copy under the SFERA Core Group statement in `README.md`.

## Consequences

- libxml2 implements XSD 1.0. The SFERA XSD declares XSD 1.1 but uses no 1.1 construct, and libxml2 ignores the declaration. An XSD 1.0 validator rejects the year `0000` and the float literal `+INF`, which XSD 1.1 allows.
- Known limitation: libxml2 rejects a valid `xs:dateTime`, `xs:date` or `xs:duration` value that has whitespace around it. A test in `test/known-limitations.test.ts` pins this behaviour so that a fix in libxml2 shows up.
- Known limitation: when an element has a child that is not allowed there, libxml2 does not check the remaining children of that element. The user fixes the reported child and lints again.
- A schema diagnostic has a line and an element path, but no column. An exact character range needs a second, position-preserving parser.
- `libxml2-wasm` does not expose libxml2's numeric error code. Telling kinds of schema error apart means matching the English message text.
