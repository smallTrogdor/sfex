# sfex-lint

The lint package checks SFERA XML against SFERA v3.00 and reports what is wrong and where. It runs in the browser and in Node. The terms in this README are defined in [`GLOSSARY.md`](./GLOSSARY.md).

## What lint checks

Lint runs three checks on each document, in this order. A check reports diagnostics only when the checks before it give none.

1. The well-formedness check decides whether the document is XML.
2. The accepted-root check reports a root element that is not an accepted root. The glossary lists the accepted roots.
3. Schema validation checks the document against the unmodified SFERA v3.00 XSD, which the package bundles.

This version has no domain rules. Lint checks each document on its own, so a problem that spans two documents of a document set gives no diagnostic.

## How to call lint

```ts
import { lint } from 'sfex-lint';

const diagnostics = await lint([{ key: 'segment-profile.xml', content: bytes }]);
```

`lint` takes a document set, which is an array of documents. Their order carries no meaning. Each document has two fields:

- `key` is a string that the caller chooses. Each diagnostic names its document by this key. Two documents in one call must not share a key, or the promise rejects.
- `content` is the XML as a `Uint8Array`, in the encoding that the document declares. Lint reads the encoding from the bytes, so the caller does not decode the text.

`lint` returns a promise of an array of diagnostics. An empty array means that lint found no problem. The promise also rejects when the engine fails in a way other than a parse error or a validation error.

## What a diagnostic contains

Every diagnostic has these fields:

- `key`: the key of the document with the problem.
- `ruleId`: the check that reported it, one of `well-formedness`, `accepted-root` and `schema-validation`.
- `severity`: always `error` in this version.
- `message`: what is wrong. The well-formedness check and schema validation give the English text of the engine, libxml2. The accepted-root check gives SFEX wording.
- `line`: the line of the problem, starting at 1.

A diagnostic can also have a `hint`, which says in SFEX wording what to change. The next section lists the problems that get one.

A diagnostic from the well-formedness check also has a `column`, starting at 1. A diagnostic from schema validation has a `path` instead, the XPath of the element with the problem. For a problem with an attribute, the path names the element that has the attribute. For schema validation and the accepted-root check, `line` is the line where the start tag of the element ends.

## Hints

A hint is a sentence that says what to change to resolve one diagnostic. It names the element or the attribute involved, and the allowed elements, values, pattern or bound. A hint does not replace the `message`.

An `accepted-root` diagnostic always has a hint. The hint lists the eleven accepted roots and says that an accepted root has no namespace. It is the same for every root that is not accepted, because lint does not guess which root the user meant.

In this version, a `well-formedness` diagnostic gets a hint for these problems:

- An end tag does not match the element that is open. The hint names both changes: correct the end tag, or close the open element before it.
- The document is empty.
- The document ends before an element is closed. The hint names the element and the line of its start tag.
- The document has content after the end of the root element.
- A `&` in text or in an attribute value is not escaped, or a `<` in text is not escaped. libxml2 writes three sentences for this, and each one has its own hint. Where a sentence has a second cause, the hint names it too: a reference without its `;`, or an element name that is not valid.
- An attribute has a problem: its value has no quotes or no closing quote, it has no value, it appears twice, or its value contains a `<`. libxml2 writes the sentence about a `<` also when the value of the attribute before it has no closing quote, so that hint names both changes.
- The XML declaration is not at the start of the document.
- The document uses an entity that is not defined, such as `&nbsp;`.
- An element or an attribute has a namespace prefix that is not declared.
- The document does not start with an element, for example because the file is not XML.

After the first message about a problem, libxml2 can write follow-on messages such as `attributes construct error`. They name no cause and get no hint. Messages about DTD declarations, the encoding, comments, CDATA sections, processing instructions and parser limits get no hint either.

A `schema-validation` diagnostic gets a hint for these problems:

- A required attribute is missing.
- An attribute is not allowed on the element.
- An element is not expected at its position. The engine writes the same message for an unknown element, a repeated element and an element in the wrong order, so the hint lists the elements allowed at that position. libxml2 lists at most ten of them. When the list has ten names, the hint says that the allowed elements include them, because some may be missing.
- A required child element is missing.
- An element that may contain only elements contains text.
- An element that may contain only text contains elements.
- A value is not in the set of allowed values. The hint lists the allowed values.
- A value does not match a pattern. The hint gives the pattern.
- A value is too short, too long or not of the required length. The hint gives the length in characters.
- A value is below the minimum or above the maximum. The hint gives the bound.
- A value is not valid for its type. The hint names the type as libxml2 names it, such as `distanceType` or `xs:boolean`. Where the XSD declares the type inside the element or attribute, the type has no name and the hint names none. When the value has whitespace around it, the hint also says to remove the whitespace, because of the first known limitation below.

One value can break several facets of the XSD, such as a maximum length and a pattern. Each diagnostic then carries its own hint.

For the well-formedness check and schema validation, lint builds a hint from the engine's message and nothing else. The `message` stays the engine's text. Lint looks nothing up in the XSD. A diagnostic without a hint is normal. It means that lint does not recognise the message, and the `hint` field is then absent. The field is never an empty string or `null`.

Lint recognises a problem by matching the English text of the engine's message, because `libxml2-wasm` does not expose the engine's error code. [ADR 0001](./docs/adr/0001-libxml2-as-validation-engine.md) records this.

## Known limitations

Both limitations come from libxml2. [ADR 0001](./docs/adr/0001-libxml2-as-validation-engine.md) records them.

### A date, date-time or duration value with whitespace around it

The SFERA XSD allows whitespace around a value of type `xs:date`, `xs:dateTime` or `xs:duration`, because XSD removes that whitespace before it checks the value. libxml2 does not remove it and rejects the value. For example, `<MessageDateTime> 2026-01-01T00:00:00Z </MessageDateTime>` gives a `schema-validation` diagnostic, although the value is valid.

The limitation applies to elements and attributes whose type is one of these three types or a type derived from them. A derived type with a pattern, such as `UTCDateTimeType` in the SFERA XSD, is not affected, so the `datePublished` attribute of a Segment Profile passes with whitespace around its value. The test in `test/known-limitations.test.ts` pins this. It fails when libxml2 fixes the problem.

### Children after an unexpected child are not checked

When an element has a child that the XSD does not allow there, libxml2 reports that child and does not check the remaining children of that element. A problem in a later child gives no diagnostic until the user fixes the reported child and runs lint again. Other elements in the document are still checked.

### Other differences

- libxml2 implements XSD 1.0. The SFERA XSD declares XSD 1.1 but uses no construct from it. XSD 1.0 rejects the year `0000` and the float value `+INF`, which XSD 1.1 allows.
- Past line 65 535, lint counts the line of an element in the bytes itself. Where it cannot find the element, the diagnostic keeps an approximate line and does not say so. [ADR 0003](./docs/adr/0003-count-lines-past-65535-in-the-bytes.md) lists the cases.
