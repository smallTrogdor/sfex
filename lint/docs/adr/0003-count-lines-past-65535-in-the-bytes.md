# Lint counts lines past 65 535 in the bytes

libxml2 stores the line of an element in 16 bits. With `XML_PARSE_BIG_LINES` it reports, past line 65 535, the line of a text node near the element. That line is where the text node ends. It is right only when no line break lies between the element and the end of that text. An empty element on its own line was reported one line late, and a start tag over three lines was reported three lines late. We decided that lint reads the bytes of the document a second time for each schema diagnostic at or past line 65 535, follows the element path that the engine reports, and counts the lines itself. `src/element-lines.ts` holds that code.

The line of an element is the line where its start tag ends, because libxml2 uses that line up to line 65 535.

## Considered options

- Report the line that `XML_PARSE_BIG_LINES` gives. We rejected it because the spec asks for correct lines beyond line 65 535, and a user cannot tell a wrong line from a right one.
- Derive the line from the text nodes around the element. We rejected it because the line is still unknown when a start tag spans lines, and because it needs the raw memory layout of libxml2 nodes, which `libxml2-wasm` does not export.
- Ask the engine for the position of the element in document order and count start tags in the bytes. We rejected it because the XPath query walks the tree once per diagnostic.

## Consequences

- The second read handles comments, CDATA sections, processing instructions, namespace prefixes and default namespaces. It does not expand entities.
- A diagnostic keeps the line from `XML_PARSE_BIG_LINES` when the second read cannot find the element. This happens in a document with a document type declaration, in an encoding that does not store ASCII characters as single ASCII bytes, such as UTF-16, and for a path with a character outside ASCII in an element name.
- Diagnostics from the well-formedness check need no second read. The parser counts their lines in 32 bits.
- The second read depends on the form of the element paths that libxml2 writes. A change of that form in libxml2 makes the tests in `test/large-document.test.ts` fail.
