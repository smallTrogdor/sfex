# Lint counts lines past 65 535 in the bytes

libxml2 stores the line of an element in 16 bits. With `XML_PARSE_BIG_LINES` it reports, past line 65 535, the line of a text node near the element. That line is where the text node ends. It is right only when no line break lies between the element and the end of that text. An empty element on its own line was reported one line late, and a start tag over three lines was reported three lines late. We decided that lint reads the bytes of a document a second time when the root element or a schema diagnostic is at or past line 65 535. In that one read it follows the element path of each such element and counts the lines itself. `src/engine/element-lines.ts` holds that code, and the engine facade in `src/engine/engine.ts` calls it.

The line of an element is the line where its start tag ends, because libxml2 uses that line up to line 65 535.

## Considered options

- Report the line that `XML_PARSE_BIG_LINES` gives. We rejected it because the spec in issue #1 asks for correct lines beyond line 65 535, and a user cannot tell a wrong line from a right one.
- Derive the line from the text nodes around the element. We rejected it because the line is still unknown when a start tag spans lines, and because it needs the raw memory layout of libxml2 nodes, which `libxml2-wasm` does not export.
- Ask the engine for the position of the element in document order and count start tags in the bytes. We rejected it because the XPath query walks the tree once per diagnostic.

## Consequences

- The second read handles comments, CDATA sections, processing instructions, namespace prefixes, default namespaces, UTF-16 and a document type declaration without an internal subset. It does not expand entities.
- For the root element, the engine facade builds the path itself in the form that libxml2 writes, because the engine gives a path only with a schema diagnostic.
- A diagnostic keeps the line from `XML_PARSE_BIG_LINES` when the second read cannot find the element. This happens in a document whose document type declaration has an internal subset, in a UTF-32 document, and for an element whose name has a character outside ASCII in a document that is not UTF-8. The diagnostic does not say that its line is approximate.
- Diagnostics from the well-formedness check need no second read. The parser counts their lines in 32 bits.
- The second read depends on the form of the element paths that libxml2 writes. A change of that form in libxml2 makes the tests in `test/large-document.test.ts` and `src/engine/element-lines.test.ts` fail. The tests in `test/accepted-root.test.ts` for a root after line 65 535 and the tests in `src/engine/engine.test.ts` for a root in a namespace cover the paths that the engine facade builds.
