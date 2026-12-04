# Research: the Sfera Explorer lint engine

Date: 2026-12-03. Schema under test: `SFERA_v3.00.xsd` at commit `4d5aff0`.

This file collects facts for the design of the lint component. It makes no design decisions. Each claim cites a numbered source from the list at the end, or a measurement labelled M1 to M12 that the section "Measurements" describes.

## Short answers

1. Two maintained libraries run schema validation in a browser without a server: libxml2 compiled to WebAssembly, packaged as `libxml2-wasm` or `xmllint-wasm`, and Xerces-C++ compiled to WebAssembly, packaged as `xerces-wasm`. All three implement XSD 1.0. No XSD 1.1 validator exists as a JavaScript or WebAssembly package. The two XSD 1.1 validators that can reach a browser need a Python or Java runtime of several megabytes.
2. The schema uses no XSD 1.1 construct, but it declares `vc:minVersion="1.1"` on its root. Two validators that follow that declaration discard the whole schema when they run in XSD 1.0 mode. libxml2 and Xerces-C++ ignore the declaration and load the schema. For the datatypes the schema uses, XSD 1.1 accepts two lexical forms that XSD 1.0 rejects: the year `0000` and the float literal `+INF`. libxml2 has three further deviations that are bugs and not version differences. The largest is that it rejects whitespace around `xs:dateTime`, `xs:date` and `xs:duration` values.
3. CodeMirror takes UTF-16 offsets. Monaco takes 1-based line and column. Both editors convert between the two forms without a parse. libxml2 reports only a line for schema errors, plus the XPath of the node. Xerces-C++ reports line and column, but the column is the parser position after the tag, not the start of the element.
4. With `libxml2-wasm`, compiling the schema takes about 6 ms and a 5.9 MB file takes about 90 ms to parse and validate in Node on an Apple M2 Pro. That exceeds the 50 ms long-task threshold, so a Web Worker is justified for files of that size. Browser timings are not measured.
5. A second pass for project rules needs a tree with source positions. `libxml2-wasm` keeps the parsed tree and offers XPath on it, with line numbers only. Five JavaScript parsers give character offsets. They parse the same 5.9 MB file in 50 to 490 ms.

## Candidates for schema validation

### libxml2-wasm

- Version 0.7.2, published 2026-09-07, MIT licence, no dependencies [S1]. The GitHub repository had its last push on 2026-10-05 and has 12 open issues [S2].
- It builds libxml2 from a fork, `jameslan/libxml2`, at a commit whose `VERSION` file reads 2.15.1 [S3]. Upstream libxml2 released 2.15.4 on 2026-09-04 [S4].
- libxml2 documents its schema support as "XML Schemas 1.0 support" [S5].
- The WebAssembly binary is embedded in one JavaScript module through the Emscripten `SINGLE_FILE` setting [S6]. That module is 963 362 bytes, or 416 022 bytes after gzip. The wrapper modules add about 125 kB before minification [M1].
- The documented minimum browsers are Chrome 89, Edge 89 and Safari 15. The table does not list Firefox [S7]. The package is an ES module and uses top-level await [S7].
- The API splits the work into three calls. `XmlDocument.fromString` or `fromBuffer` parses, `XsdValidator.fromDoc` compiles a schema once, and `validate` checks one document. Every object needs an explicit `dispose()` [S7] [S8].
- A document that is not well-formed makes the parse call throw `XmlParseError`. An invalid document makes `validate` throw `XmlValidateError`. Both carry a `details` array. Each entry has `message`, `level`, `line`, `col`, an optional `file` and an optional `xpath` [S8] [M2].
- For schema errors `col` is always 0. The libxml2 source sets the column to 0 when it reports a validation error against a tree [S9]. The `xpath` field holds the path of the offending element, for example `/SegmentProfile/SP_Points/TimingPoint[1]` [M2].
- For an invalid attribute, `xpath` names the owning element. The attribute name appears only in the message text [M2].
- For well-formedness errors `col` is set. It is 1-based, counts Unicode code points, and points behind the token the parser consumed [M3].
- `line` stops at 65 535 unless the document is parsed with `ParseOption.XML_PARSE_BIG_LINES`. With that option the same error reported line 101 512 correctly [M4]. The cause is that libxml2 stores the node line in an `unsigned short` and keeps larger values elsewhere only when the option is set [S10].
- Correction from the work on issue #4: with the option, libxml2 reports the line where a text node near the element ends. The line is wrong when a line break lies between the element and the end of that text. The match in [M4] came from the layout of that file. ADR 0003 of the lint component has the measurements and records what lint does about it.
- The libxml2 error structure also holds a numeric error code and three string parameters [S11]. `libxml2-wasm` 0.7.2 does not copy them into `details` [S8]. Sfera Explorer would have to parse the English message to get the expected element names or the violated facet.
- It reports several errors per file but not all. After an unexpected child element, libxml2 skips the remaining children of that parent. In a test file with seven faults, libxml2 reported three. Xerces-C++ and Python `xmlschema` reported all seven, and Xerces-J reported six [M5].
- Timings are in the section "Web Worker".

### xmllint-wasm

- Version 5.3.0, published 2026-08-05, MIT licence, no dependencies [S12]. The repository had its last push on 2026-11-19 and has one open issue [S13].
- It is the `xmllint` command-line tool compiled to WebAssembly. The binary reports libxml2 2.13.8 [M6]. The file `xmllint.wasm` is 778 732 bytes, or 272 983 bytes after gzip. The JavaScript files add about 34 kB [M1].
- Each `validateXML` call starts a new Worker, instantiates the module, writes the schema and the document to an in-memory file system and runs the tool once [S14]. The schema is compiled again on every call.
- The result has `valid`, `errors`, `rawOutput` and `normalized`. Each error has `rawMessage`, `message` and `loc`, and `loc` holds only `fileName` and `lineNumber` [S14]. The library gets these by splitting the text that `xmllint` prints [S14]. It has no column, no XPath and no error code.
- For a file that is not well-formed, the context lines and the caret line that `xmllint` prints arrive as extra entries in `errors` with `loc: null` [M6].
- Line numbers above 65 535 are correct without an option [M4].
- It shows the same skipping of sibling elements as `libxml2-wasm` [M5].
- The README states that Firefox needs a bundler because of module Workers [S14]. I did not test this claim against current Firefox.

### xerces-wasm

- Version 2.0.2, published 2026-09-21, MIT licence for the wrapper and Apache-2.0 for Xerces-C++, no dependencies [S15]. The first release was on 2026-04-28 and the package has one maintainer [S15]. The repository has 18 stars and 14 open issues [S16].
- The README states full XSD 1.0 support [S17].
- `xerces_validator.wasm` is 2 181 054 bytes, or 644 561 bytes after gzip. The loader script adds 110 kB [M1].
- The published entry point is CommonJS and imports `fs/promises` and `Buffer` [M7]. A browser build needs a bundler that handles both. The README links a browser playground [S17].
- `createProjectValidator` compiles the schema once. `validate` returns `valid`, `parseErrors` and `schemaErrors`. Each entry has `message`, `line`, `column` and `severity` [S17].
- The column is 1-based and counts UTF-16 code units. It is the parser position after the start tag or end tag, not the start of the element [M7].
- Content model errors are reported twice. The first entry sits at the unexpected element. The second sits at the end tag of the parent and can be dozens of lines away [M7].
- It continues after an unexpected element and reported all seven faults in the sibling test [M5].
- It has no XPath, no node reference and no error code [S17].
- It loads the SFERA schema, so Xerces-C++ ignores `vc:minVersion` [M7].

### Python xmlschema under Pyodide

- `xmlschema` 4.3.2 is a pure Python wheel under the MIT licence. It depends on `elementpath` [S18]. It has an XSD 1.1 class, `XMLSchema11` [M8].
- Pyodide 314.0.8 is under MPL-2.0 [S19]. Its core files are `pyodide.asm.wasm` at 9.6 MB, `python_stdlib.zip` at 2.5 MB and `pyodide.asm.mjs` at 1.25 MB. After gzip the three total about 6.3 MB. The two wheels add 0.77 MB [M8].
- Under Pyodide in Node, loading the runtime took 0.95 s, importing `xmlschema` 0.62 s, building the XSD 1.1 schema 0.49 s and validating a 2.9 MB file 0.87 s [M8].
- When it parses from a string, each error has a reason and an element path. The `sourceline` attribute is `None` [M8].
- `iter_errors` continues after an unexpected element. It reported all seven faults in the sibling test [M5].
- It has its own deviations from the specification. The section on XSD versions lists them.

### Xerces-J with XSD 1.1

- Apache publishes Xerces2 Java 2.12.2 in a build named `xml-schema-1.1` under Apache-2.0 [S20].
- Run natively on a JVM with the flag `-xsd11`, it loads the SFERA schema and reports line, column and a `cvc-` rule key for each error [M9]. After an unexpected element it still validates the siblings, but it reports no second unexpected element in the same parent. It found six of the seven faults in the sibling test [M5].
- The archive holds `xercesImpl.jar` at 1.61 MB, `xml-apis.jar` at 0.23 MB, the XPath 2 processor at 0.69 MB, `icu4j.jar` at 0.52 MB and a small parser runtime [M9].
- CheerpJ is a proprietary Java runtime for the browser. Its Community licence is free for non-commercial open-source projects that load the runtime from the CheerpJ CDN and show a "Built with CheerpJ" credit [S21]. I did not run Xerces-J under CheerpJ or TeaVM, so load time and memory are unknown.
- Loading a runtime from a third-party CDN does not send SFERA files anywhere, but it is a network dependency that the other candidates do not have. This is my reading of the licence text, not a tested result.

### SaxonJS

- SaxonJS does not validate against schemas. The README of `saxon-js` 2.7.0 and of `saxonjs-he` 3.0.0-beta2 both list schema-awareness among the parts that SaxonJS leaves out [S22].
- Both packages ship obfuscated JavaScript under a Saxonica licence that forbids modification and reverse engineering [S22].

### A validator generated from the XSD at build time

- I found no maintained tool that compiles an XSD into a JavaScript validator. `jsonix-schema-compiler` had its last release in 2016, `cxsd` in 2016 and `xsd2jsonschema` in 2020 [S23].
- The schema uses a small part of XSD, which bounds the work for a custom generator. It has 340 global elements, 73 global types and 282 global attributes. It uses `sequence` and `choice`, extension of complex types, simple content, and the facets `enumeration`, `pattern`, `length`, `minLength`, `maxLength`, `minInclusive`, `maxInclusive` and `whiteSpace`. It has no restriction of complex content, no substitution groups, no `xs:list`, no `xs:union`, no identity constraints, no default values and no occurrence bound other than 0, 1 and unbounded [M10].
- It uses eight `xs:pattern` values. All eight are character classes with counted repetition [M10].
- Licence question for the user. The README forbids copying the XSD and then extending or modifying it. A JavaScript validator or a JSON model generated from the XSD is a derived form of it. Whether the SFERA Core Group statement covers that form is not something I can determine from the README.

## XSD 1.0 against XSD 1.1 for this schema

### The version declaration

The root element of the schema carries `vc:minVersion="1.1"`. XSD 1.1 defines this attribute. A processor compares the value with its own version and ignores the element and all its descendants when its version is lower [S24].

- Python `xmlschema` in XSD 1.0 mode loads zero element declarations from the SFERA schema. Every document then fails at its root [M8].
- Xerces-J in XSD 1.0 mode reports that it cannot find the declaration of the root element. With `-xsd11` the same document is valid [M9].
- libxml2 2.9.13, 2.13.8 and 2.15.1 and Xerces-C++ load the schema [M2] [M6] [M7]. They ignore the attribute.

By the schema's own declaration, an XSD 1.1 processor is the intended reader.

### Differences found

I built a probe schema with one element for each built-in type and facet combination that the SFERA schema uses, and 248 test values. I ran it through Python `xmlschema` and Xerces-J in both modes, three libxml2 versions and Xerces-C++ [M11]. For 222 values all engines agree with each other, apart from the outdated system libxml2 2.9.13.

Two differences come from the XSD version. XSD 1.1 added both, and its change log names them [S25] [S26].

| Value | Types in the SFERA schema | XSD 1.0 engines and libxml2 | XSD 1.1 engines |
| --- | --- | --- | --- |
| Year `0000` | `xs:dateTime`, `xs:date` | invalid | valid |
| `+INF` | `xs:double`, `xs:float` | invalid | valid |

In both cases an XSD 1.0 validator reports an error for a value that XSD 1.1 allows. I found no case where XSD 1.0 validation accepts something that XSD 1.1 rejects. Both values are unlikely in SFERA data.

Three differences are libxml2 bugs. They occur in 2.13.8 and 2.15.1, and both Xerces engines disagree with libxml2 on each.

| Input | libxml2 result | Correct result | Effect |
| --- | --- | --- | --- |
| Whitespace before or after a value of plain `xs:dateTime`, `xs:date` or `xs:duration` | invalid, with inconsistent handling of leading and trailing whitespace | valid, because these types collapse whitespace | false error |
| `xs:duration` value `PT1.S` | valid | invalid | missed error |
| `xs:double` value `1e` | valid | invalid | missed error |

The whitespace bug matters most. A value written on its own indented line, between the start tag and the end tag, fails. The schema declares `xs:dateTime` directly 11 times, `xs:date` once and `xs:duration` 9 times [M10]. Types that restrict `xs:dateTime` with a pattern are not affected, and neither are the numeric types or `xs:boolean` [M11]. A title search of the libxml2 issue tracker for "dateTime whitespace" and two similar phrases returned nothing [S27].

The reference engines have deviations of their own, which matters if one of them becomes the oracle in tests.

- Python `xmlschema` accepts `1 000` as `xs:decimal`, accepts a non-ASCII digit as `xs:int`, accepts `NaN` for a float type with a numeric range, and raises `OverflowError` for a year with 14 digits [M11].
- Xerces-J counts string length in UTF-16 code units, so two emoji fail a `length` of 2 [M11].
- Xerces-C++ accepts the leap second `23:59:60`, accepts `NaN` for a float type with a numeric range, and counts string length the same way as Xerces-J [M11].
- The system `xmllint` on macOS, libxml2 2.9.13, rejects `+1` for unsigned types and integers longer than 24 digits. libxml2 2.13.0 lifted the length limit [S28] [M11].

### Agreement on real files

The SBB project DAS publishes 1 389 SFERA XML files as mock data. I took every 35th file, 40 in total. All 40 are valid against `SFERA_v3.00.xsd` under libxml2 2.15.1 and under Xerces-J in XSD 1.1 mode [M12].

## Positions

### What the editors expect

- `@codemirror/lint` 6.9.8 takes a `Diagnostic` with `from`, `to`, `severity` and `message`. `severity` is one of `hint`, `info`, `warning` and `error`. A lint source may return a promise [S29].
- CodeMirror positions count UTF-16 code units. A line break counts as one unit, also when the file uses CRLF [S30]. By default CodeMirror splits lines at `\n`, `\r\n` and `\r` [S31].
- `Text.line(n)` returns the start offset of line `n`, and `Text.lineAt(pos)` returns the line of an offset [S31]. Both directions need no parse.
- Monaco 0.58.0 takes `IMarkerData` with `startLineNumber`, `startColumn`, `endLineNumber`, `endColumn`, `severity` and `message`. Lines and columns start at 1. The model converts with `getOffsetAt` and `getPositionAt` [S32].

### What the validators give

| Source | Line | Column | Other |
| --- | --- | --- | --- |
| libxml2 schema error | yes, start tag of the element | no, always 0 | XPath of the element |
| libxml2 well-formedness error | yes | yes, code points, 1-based, after the token | none |
| Xerces-C++ | yes | yes, UTF-16 units, 1-based, after the tag | none |
| Python `xmlschema` from a string | no | no | element path |
| Xerces-J | yes | yes, after the tag | `cvc-` rule key |

No validator returns a start offset and an end offset for the element, attribute or text that is wrong.

### Offsets against line and column

- Line and column from a validator map to both editors directly, because both editors resolve a line number to an offset.
- An offset into the raw file string equals a CodeMirror offset only when the file has no CRLF line breaks. For a CRLF file, each earlier line break shifts the offset by one [S30]. Line numbers are not affected.
- A column in code points equals a UTF-16 column only while the line has no character outside the Basic Multilingual Plane [M3].
- Marking a range, not only a line, needs the end of the element name, attribute or value. Only a position-preserving parse of the same text gives that. The section "Second pass" lists the parsers.
- The XPath that libxml2 returns uses a positional index among siblings of the same name and omits the index when the element has no such sibling [M2]. A tree built by another parser can resolve it. The SFERA schema has no target namespace, so the paths contain no prefixes.

## Web Worker

All timings are from Node 24.22.1 on an Apple M2 Pro. They are not browser timings.

| Step | libxml2-wasm | xerces-wasm |
| --- | --- | --- |
| Module initialisation | 20 ms | 11 ms |
| Schema, first compile | 20 ms | 62 ms |
| Schema, later compiles | 5.5 ms | 24 ms |
| 0.14 MB file | 2.4 ms | not measured |
| 1.2 MB file | 19 ms | not measured |
| 2.9 MB file | 44 ms | 146 ms |
| 5.9 MB file | 90 ms | 280 ms |

Sources: [M2] for `libxml2-wasm`, [M7] for `xerces-wasm`. The `libxml2-wasm` file timings are parse plus validation from a string.

- `xmllint-wasm` took 42 to 48 ms for a 163 byte file and 160 ms for the 5.9 MB file. Each figure includes the Worker start and the schema compile [M6].
- `libxml2-wasm` parses the 5.9 MB file in 42 ms from a `Uint8Array` and in 74 ms from a string [M2]. Its documentation recommends the buffer call for large documents [S33].
- The WebAssembly memory grew by about 38 MiB for the 5.9 MB document [M2].
- The W3C Long Tasks specification treats a task of 50 ms or more as long [S34]. With `libxml2-wasm`, files above roughly 3 MB cross that line on this machine. Slower devices cross it earlier.
- Sending the 5.9 MB string to a Node worker thread and back took about 1 ms. Encoding it to UTF-8 took 1.5 ms, and a transferred `ArrayBuffer` took less than 0.1 ms [M2].
- `xmllint-wasm` always runs in its own Worker [S14]. `libxml2-wasm` and `xerces-wasm` run on the calling thread [S7] [S17].
- The largest real SFERA file I found is 55 kB [M12]. The "several megabytes" case rests on synthetic files.

## Second pass for rules the XSD cannot express

A rule such as a cross-reference between a Journey Profile and its Segment Profiles needs to find elements, read attributes and report a position for each finding.

- `libxml2-wasm` keeps the parsed document. It offers XPath queries on it and a `line` property on each node [S8] [M2]. Rules can run on that tree with no second parse. Positions are then lines only, and above line 65 535 they are approximate even with `XML_PARSE_BIG_LINES`.
- `xmllint-wasm` and `xerces-wasm` return no tree [S14] [S17].
- The table lists JavaScript parsers that keep positions. Times are for the 5.9 MB file with 88 322 elements [M2].

| Parser | Version, licence | Position data | Time | Status |
| --- | --- | --- | --- | --- |
| `saxes` | 6.0.0, ISC | offset, line and column of the parser at each event | 50 ms | repository archived, last release 2021 [S35] |
| `sax` | 1.6.1, BlueOak-1.0.0 | offset, line, column and `startTagPosition` | 163 ms | released 2026-07 [S36] |
| `fast-xml-parser` | 5.12.1, MIT | `startIndex` and `endIndex` per element with `captureMetaData` | 171 ms | released 2026-11 [S37] |
| `@xmldom/xmldom` | 0.9.12, MIT | `lineNumber` and `columnNumber` per node, no offset | 258 ms | released 2026-08 [S38] |
| `@lezer/xml` | 1.0.6, MIT | `from` and `to` offsets for every syntax node | 486 ms | moved to `code.haverbeke.berlin`, GitHub copy archived [S39] |

- `@lezer/xml` is the parser inside `@codemirror/lang-xml` [S40]. If the GUI uses CodeMirror with that language package, the editor already holds this tree, and its offsets are CodeMirror offsets. It is a syntax tree for highlighting and tolerates broken input. It does not check well-formedness.
- `saxes` and `sax` are event parsers. The caller builds the tree and records the offsets.
- The browser `DOMParser` gives no source positions. I did not measure it because Node has none.

## Messages

- libxml2 messages are English sentences with the element name, the attribute name if any, the facet and the offending value in fixed places. A content model error lists the expected element names [M2]. The wording comes from format strings in `xmlschemas.c` [S9].
- The numeric error code would identify the kind of error without text matching, but `libxml2-wasm` does not expose it [S8] [S11].
- Xerces-C++ messages name the expected content as the full content model of the parent, which for some SFERA elements runs to several hundred characters [M7].
- Xerces-J prefixes each message with the key of the validation rule in the XSD specification [M9].

## Test corpus

- The repository `SchweizerischeBundesbahnen/DAS` is under GPL-3.0, the same licence as Sfera Explorer [S41]. Its directory `sfera_mock/src/main/resources/static_sfera_resources` holds 1 389 XML files, 4.3 MB in total [M12].
- The files are written for SFERA 4.00. The repository carries a `SFERA_4.00.xsd` with `version="4.00"` [M12]. The 40 sampled files are also valid against v3.00.
- The sampled files have the roots `G2B_EventPayload`, `SegmentProfile`, `TrainCharacteristics`, `RelatedTrainInformation` and `JourneyProfile`. None has one of the six message roots [M12].
- A GitHub code search also finds `Tylland/transition`, which holds SFERA v3 sample messages in a folder named after an appendix of the specification. That repository has no licence [S42]. I did not open the files.
- I did not check whether UIC distributes sample messages with IRS 90940.

## Where the findings argue against "XML as a string"

- A file can declare an encoding other than UTF-8. When such a file has already been decoded to a string, `libxml2-wasm` re-encodes the string as UTF-8 and then follows the declaration. A declaration of ISO-8859-1 produced wrong characters with no error, and a declaration of UTF-16 produced a parse error. The same ISO-8859-1 content passed as bytes parsed correctly [M2]. The parse option `XML_PARSE_IGNORE_ENC` exists for this case [S8]. I did not test it.
- The byte call of `libxml2-wasm` is 1.8 times faster than the string call for a 5.9 MB file [M2] [S33].
- Bytes transfer to a Worker without a copy. A string is copied [M2].
- In favour of a string, both editors hold the document as a string, and every offset they accept is an offset into that string [S30] [S32].

## Comparison table

| | libxml2-wasm | xmllint-wasm | xerces-wasm | xmlschema on Pyodide | Xerces-J on CheerpJ | SaxonJS | Generated validator |
| --- | --- | --- | --- | --- | --- | --- | --- |
| XSD version | 1.0 | 1.0 | 1.0 | 1.0 and 1.1 | 1.0 and 1.1 | none | whatever is built |
| Loads the SFERA schema | yes | yes | yes | only in 1.1 mode | only in 1.1 mode | no | not applicable |
| Position of a schema error | line, XPath | line | line, column after the tag | element path | line, column after the tag | none | chosen by Sfera Explorer |
| Errors per file | 3 of 7 faults, skips siblings after a content error | same as libxml2-wasm | 7 of 7 | 7 of 7 | 6 of 7 | none | chosen by Sfera Explorer |
| Error code | no | no | no | no | rule key in the message | none | chosen by Sfera Explorer |
| Keeps a tree for a second pass | yes, with lines | no | no | yes, in Python | not tested | no | chosen by Sfera Explorer |
| Download after gzip | 0.42 MB plus wrapper | 0.27 MB plus 34 kB | 0.64 MB plus loader | about 7 MB | 3 MB of jars plus the runtime | not applicable | smallest |
| Schema compile | 6 ms | on every call | 24 ms | 490 ms | not measured in a browser | none | at build time |
| 5.9 MB file | 90 ms | 160 ms per call | 280 ms | about 1.7 s by extrapolation | not measured in a browser | none | unknown |
| Licence | MIT | MIT | MIT and Apache-2.0 | MIT on MPL-2.0 | Apache-2.0 on a proprietary runtime | proprietary | open question |
| GPL-3.0 compatible | yes [S43] | yes [S43] | yes [S43] | yes [S43] | Xerces yes, runtime no | no | open question |
| Maintenance | release 2026-09, one author | release 2026-08 | first release 2026-04, one author | release 2026-06 | Xerces-J 2.12.2 | not applicable | Sfera Explorer |
| Known wrong results | whitespace on date types, `PT1.S`, `1e` | same as libxml2-wasm | leap second, string length in UTF-16 units | `1 000`, non-ASCII digits, `NaN` in ranges | string length in UTF-16 units | none | unknown |

The 1.7 s figure for Pyodide scales the measured 0.87 s for 2.9 MB linearly. It is an estimate.

## Questions I could not answer

1. How long each step takes in Chrome, Firefox and Safari, and on a slow laptop. All timings are from Node on one fast machine.
2. Whether `libxml2-wasm` works in current Firefox. Its documentation does not list Firefox.
3. Whether the libxml2 whitespace bug on `xs:dateTime`, `xs:date` and `xs:duration` is known upstream, and whether 2.15.4 still has it. I tested 2.9.13, 2.13.8 and 2.15.1.
4. Whether libxml2 and an XSD 1.1 validator disagree on any content model in the schema. The 40 SBB files and my synthetic files gave the same results, but I did not test each of the 340 element declarations with invalid content.
5. Whether Xerces-J runs under CheerpJ or TeaVM, and what it costs in load time and memory.
6. Whether a validator or data model generated from the XSD counts as a modified copy under the SFERA Core Group statement. This is for the user and UIC.
7. Whether Sfera Explorer may copy the SBB mock files into its repository as fixtures. The repository licence is GPL-3.0, but I did not check for separate notices on the data.
8. Which rules IRS 90940 states that the XSD cannot express. I did not read the specification.
9. How large real SFERA files get. The largest SBB mock file is 55 kB.
10. Whether UIC publishes sample messages, and under what terms.
11. Whether `XML_PARSE_IGNORE_ENC` makes the string call of `libxml2-wasm` safe for files that declare another encoding.
12. Whether the `libxml2-wasm` author would accept a change that exposes the libxml2 error code and string parameters.

## Measurements

I ran these on 2026-12-03 with Node 24.22.1, Python 3.13.4 and OpenJDK 21.0.13 on an Apple M2 Pro. The scripts and data are in `/tmp/sfex-research` and are not part of the repository.

No valid SFERA sample was in the repository. I generated synthetic `SegmentProfile` documents from the schema structure with a script that walks the schema through Python `xmlschema`. The files are 163 bytes, 0.14 MB, 1.2 MB, 2.9 MB and 5.9 MB. All are valid under libxml2 and under `xmlschema` in XSD 1.1 mode, where checked. I then injected errors at known lines.

- M1. File sizes from the unpacked npm packages, gzip at the default level.
- M2. `libxml2-wasm` 0.7.2 in Node. Timings are the second of two runs. The error file holds seven injected errors. Also the encoding tests, the worker round trip, the memory reading from `process.memoryUsage().external`, and the parser comparison.
- M3. Eight one-line documents with an error behind ASCII and non-ASCII text, parsed with `libxml2-wasm`. In all eight the reported column equals the number of code points up to the end of the offending token, plus one.
- M4. The 5.9 MB file has 101 518 lines. An error on line 101 512 is reported as 65 535 by default and as 101 512 with `XML_PARSE_BIG_LINES`. Other layouts around the element give a wrong line with the option, see ADR 0003 of the lint component.
- M5. A document with seven faults: two unexpected elements around a sibling that has an undeclared attribute and a value that breaks a pattern, an unexpected element in a second parent, a repeated element, and an unexpected element behind the repeated one. Run through all five engines.
- M6. `xmllint-wasm` 5.3.0 in Node, with the same files. The version comes from running the tool with `--version`.
- M7. `xerces-wasm` 2.0.2 in Node, with the same files, and a reading of `dist/index.js`.
- M8. `xmlschema` 4.3.2 natively and under Pyodide 314.0.8 in Node.
- M9. Xerces2 Java 2.12.2, `xml-schema-1.1` build, with the sample program `jaxp.SourceValidator`.
- M10. Counts from `grep` on the schema and from the component model of `xmlschema`.
- M11. The probe schema and 248 values. The probe schema is my own file. For the XSD 1.0 modes of `xmlschema` and Xerces-J I removed `vc:minVersion` from the probe schema, not from the SFERA schema.
- M12. `SchweizerischeBundesbahnen/DAS` at branch `main` on 2026-12-03, file list from the GitHub API.

## Sources

- S1. npm registry, `libxml2-wasm`. https://www.npmjs.com/package/libxml2-wasm
- S2. GitHub, `jameslan/libxml2-wasm`. https://github.com/jameslan/libxml2-wasm
- S3. `jameslan/libxml2` at commit `f52e859`, file `VERSION`, the submodule of `libxml2-wasm` tag `v0.7.2`. https://github.com/jameslan/libxml2/tree/f52e859efe97cf3f0b78d731976402748878529a
- S4. libxml2 releases. https://gitlab.gnome.org/GNOME/libxml2/-/releases
- S5. libxml2 `README.md` at v2.15.1, build option `--with-schemas`. https://gitlab.gnome.org/GNOME/libxml2/-/blob/v2.15.1/README.md
- S6. `libxml2-wasm` at v0.7.2, `binding/emcc.txt`. https://github.com/jameslan/libxml2-wasm/blob/v0.7.2/binding/emcc.txt
- S7. `libxml2-wasm` documentation. https://jameslan.github.io/libxml2-wasm/index.html
- S8. `libxml2-wasm` 0.7.2, type declarations `lib/validates.d.mts`, `lib/libxml2.d.mts`, `lib/document.d.mts`, `lib/nodes.d.mts` and the module `lib/libxml2.mjs`, in the npm package.
- S9. libxml2 v2.15.1, `xmlschemas.c`, function `xmlSchemaErr4Line`. https://gitlab.gnome.org/GNOME/libxml2/-/blob/v2.15.1/xmlschemas.c
- S10. libxml2 v2.15.1, `include/libxml/tree.h`, field `line` of `struct _xmlNode`, and `SAX2.c`, use of `XML_PARSE_BIG_LINES`. https://gitlab.gnome.org/GNOME/libxml2/-/blob/v2.15.1/SAX2.c
- S11. libxml2 v2.15.1, `include/libxml/xmlerror.h`, `struct _xmlError`. https://gitlab.gnome.org/GNOME/libxml2/-/blob/v2.15.1/include/libxml/xmlerror.h
- S12. npm registry, `xmllint-wasm`. https://www.npmjs.com/package/xmllint-wasm
- S13. GitHub, `noppa/xmllint-wasm`. https://github.com/noppa/xmllint-wasm
- S14. `xmllint-wasm` 5.3.0, `README.md`, `index-browser.mjs` and `index-node.d.ts`, in the npm package.
- S15. npm registry, `xerces-wasm`. https://www.npmjs.com/package/xerces-wasm
- S16. GitHub, `harshanacz/xerces-wasm-validator`. https://github.com/harshanacz/xerces-wasm-validator
- S17. `xerces-wasm` 2.0.2, `README.md`, in the npm package.
- S18. PyPI, `xmlschema` and `elementpath`. https://pypi.org/project/xmlschema/ and https://pypi.org/project/elementpath/
- S19. npm registry, `pyodide`. https://www.npmjs.com/package/pyodide
- S20. Apache Xerces2 Java 2.12.2, XML Schema 1.1 binary distribution. https://dlcdn.apache.org/xerces/j/binaries/
- S21. CheerpJ documentation, licensing. https://cheerpj.com/docs/licensing
- S22. `saxon-js` 2.7.0 and `saxonjs-he` 3.0.0-beta2, `readme.md` and `LICENSE.txt`, in the npm packages. https://www.npmjs.com/package/saxon-js
- S23. npm registry, `jsonix-schema-compiler`, `cxsd`, `xsd2jsonschema`.
- S24. W3C XML Schema Definition Language 1.1 Part 1, section 4.2.2, conditional inclusion. https://www.w3.org/TR/xmlschema11-1/#cip
- S25. W3C XML Schema Definition Language 1.1 Part 2, appendix I.3, changes to date and time datatypes. https://www.w3.org/TR/xmlschema11-2/#sec-chdt
- S26. W3C XML Schema Definition Language 1.1 Part 2, appendix I.2, changes to numerical datatypes. https://www.w3.org/TR/xmlschema11-2/#sec-chnum
- S27. libxml2 issue tracker, title search on 2026-12-03. https://gitlab.gnome.org/GNOME/libxml2/-/issues
- S28. libxml2 `NEWS`, entry for v2.13.0 on schema decimals of unlimited length. https://gitlab.gnome.org/GNOME/libxml2/-/blob/v2.15.1/NEWS
- S29. `@codemirror/lint` 6.9.8, `dist/index.d.ts`, in the npm package. https://codemirror.net/docs/ref/#lint
- S30. CodeMirror system guide, document offsets. https://codemirror.net/docs/guide/
- S31. `@codemirror/state` 6.7.6, `dist/index.d.ts`, `Text`, `Line` and `EditorState.lineSeparator`. https://codemirror.net/docs/ref/#state
- S32. `monaco-editor` 0.58.0, `monaco.d.ts`, `IMarkerData`, `IPosition`, `getOffsetAt` and `getPositionAt`. https://unpkg.com/monaco-editor@0.58.0/monaco.d.ts
- S33. `libxml2-wasm` at v0.7.2, `docs/performance.md`. https://github.com/jameslan/libxml2-wasm/blob/v0.7.2/docs/performance.md
- S34. W3C Long Tasks API. https://www.w3.org/TR/longtasks-1/
- S35. npm registry and GitHub, `saxes`. https://github.com/lddubeau/saxes
- S36. npm registry, `sax`, and its `README.md`. https://www.npmjs.com/package/sax
- S37. `fast-xml-parser` 5.12.1, `src/fxp.d.ts`, option `captureMetaData`. https://www.npmjs.com/package/fast-xml-parser
- S38. `@xmldom/xmldom` 0.9.12, `readme.md` and `index.d.ts`, option `locator`. https://www.npmjs.com/package/@xmldom/xmldom
- S39. `lezer-parser/xml` README, notice of the move. https://github.com/lezer-parser/xml and https://code.haverbeke.berlin/lezer/xml
- S40. `@codemirror/lang-xml` 6.1.0, `README.md`. https://www.npmjs.com/package/@codemirror/lang-xml
- S41. GitHub, `SchweizerischeBundesbahnen/DAS`. https://github.com/SchweizerischeBundesbahnen/DAS
- S42. GitHub, `Tylland/transition`. https://github.com/Tylland/transition
- S43. GNU list of licences, entries for Expat, ISC, Apache 2.0 and MPL 2.0. https://www.gnu.org/licenses/license-list.html
