# sfex-lint

The lint package checks SFERA XML against SFERA v4.00 and reports what is wrong and where. It runs in the browser and in Node. The terms in this README are defined in [`GLOSSARY.md`](./GLOSSARY.md).

## What lint checks

Lint runs three checks on each document, in this order. A check reports diagnostics only when the checks before it give none.

1. The well-formedness check decides whether the document is XML.
2. The accepted-root check reports a root element that is not an AcceptedRoot. The AcceptedRoots are `JourneyProfile`, `SegmentProfile`, `TrainCharacteristics`, `RelatedTrainInformation`, `G2B_EventPayload`, `SFERA_G2B_ReplyMessage` and `SFERA_G2B_EventMessage`, in no namespace. The root glossary defines them.
3. Schema validation checks the document against the unmodified SFERA v4.00 XSD, which the package bundles.

Then the domain rules run on the Journey file set. The Journey file set holds every document that is well-formed and has an AcceptedRoot. Schema diagnostics do not keep a document out of the Journey file set, so a document can get schema diagnostics and domain-rule diagnostics in the same run. The domain rules have no order among them. [ADR 0005](./docs/adr/0005-domain-rules-run-as-an-unordered-chain.md) records this.

| Rule id                           | Severity  | What it reports                                                                                                                                                                                                                           |
| --------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `segment-profile-reference-match` | `error`   | A SegmentProfileReference in a JourneyProfile that matches no SegmentProfile in the Journey file set.                                                                                                                                     |
| `version-integer`                 | `error`   | A version attribute that is not an integer: `SP_VersionMajor` and `SP_VersionMinor` on a SegmentProfile or a SegmentProfileReference, and `TC_VersionMajor` and `TC_VersionMinor` on a TrainCharacteristics or a TrainCharacteristicsRef. |
| `segment-profile-referenced`      | `warning` | A SegmentProfile in the Journey file set that no SegmentProfileReference in any JourneyProfile of the Journey file set matches.                                                                                                           |
| `timing-point-constraints-match`  | `error`   | A TimingPointConstraints whose `TP_ID` no TimingPoint of the referenced SegmentProfile has, and each TimingPointConstraints after the first with the same `TP_ID` in one SegmentProfileReference.                                         |
| `timing-point-id-unique`          | `error`   | Each TimingPoint after the first with the same `TP_ID` in one SegmentProfile.                                                                                                                                                             |
| `physical-signal-id-unique`       | `error`   | Each Signal after the first with the same `signal_ID_Physical` in one SegmentProfile.                                                                                                                                                     |
| `journey-profile-present`         | `warning` | A Journey file set without a JourneyProfile, also an empty document set. The diagnostic is about the Journey file set as a whole.                                                                                                         |

A SegmentProfileReference matches a SegmentProfile when `SP_ID` is the same string and both versions are equal. Two integers compare by value, so `01` matches `1`. A version that is not an integer matches only the same text, and `version-integer` reports it. A reference without `SP_VersionMinor` matches only a SegmentProfile without one. `SP_Zone` is not part of the match. `segment-profile-reference-match` and `segment-profile-referenced` use the same match. They read JourneyProfiles and SegmentProfiles in BareSourceFiles and inside SFERA messages, and they compare every reference of the Journey file set with every SegmentProfile of the Journey file set. A reference inside an `AlternativeItinerary` counts.

A version mismatch gives two diagnostics: a `segment-profile-reference-match` error on the reference, and a `segment-profile-referenced` warning on the SegmentProfile.

An integer is ASCII digits only. The XSD types the versions as strings, so `2.1`, `-1`, `+1`, ` 1` and `a` pass schema validation and get a `version-integer` diagnostic. Each attribute gives its own diagnostic.

A `TP_ID` identifies a TimingPoint within its SegmentProfile, and a `signal_ID_Physical` identifies a Signal within its SegmentProfile. The same id in two SegmentProfiles is valid, as at a switchback, where the train passes one place in two SegmentProfiles. `timing-point-id-unique` and `physical-signal-id-unique` read the TimingPoints and Signals in the `SP_Points` of each SegmentProfile. Two documents with the same SegmentProfile count as two SegmentProfiles. Ids compare as exact strings.

`timing-point-constraints-match` reads each TimingPointConstraints that names its TimingPoint with a `TP_ID_Reference`. It compares the `TP_ID` with the TimingPoints of the SegmentProfile that the SegmentProfileReference matches, and with no other SegmentProfile of the Journey file set. It skips a constraint with a `TimingPointZoneReference`. It also skips every constraint of a reference that matches no SegmentProfile, because `segment-profile-reference-match` reports that reference. A repeated constraint on a `TP_ID` that the SegmentProfile does not have gives both errors.

The domain rules skip an element without `SP_ID`, `TC_ID` or the major version, because schema validation reports it. They also skip a TimingPoint without `TP_ID`, a Signal without `signal_ID_Physical`, and the TimingPoints and Signals of a SegmentProfile that they skip.

## How to call lint

```ts
import { lint } from 'sfex-lint';

const diagnostics = await lint([{ key: 'segment-profile.xml', content: bytes }]);
```

`lint` takes a document set, which is an array of documents. Their order carries no meaning. Each document has two fields:

- `key` is a string that the caller chooses. Each diagnostic names its document by this key. Two documents in one call must not share a key, or the promise rejects.
- `content` is the XML as a `Uint8Array`, in the encoding that the document declares. Lint reads the encoding from the bytes, so the caller does not decode the text.

`lint` returns a promise of an array of diagnostics. An empty array means that lint found no problem. The promise also rejects when the engine fails in a way other than a parse error or a validation error.

## How to import a SourceFile

```ts
import { importSourceFile } from 'sfex-lint';

const result = await importSourceFile({ fileName: 'reply.xml', content: bytes });
```

`importSourceFile` turns one SourceFile into the JourneyFiles it yields, by the rules that the accepted-root check also follows. [ADR 0007](./docs/adr/0007-lint-owns-unwrapping-source-files.md) records why lint owns these rules. The client calls it at import and passes lint the JourneyFiles, never the message.

- A BareSourceFile yields itself, with its bytes and its file name unchanged.
- A `SFERA_G2B_ReplyMessage` yields each `JourneyProfile`, `SegmentProfile`, `TrainCharacteristics` and `RelatedTrainInformation` of its `G2B_ReplyPayload`, in document order. Import drops every other child of `G2B_ReplyPayload`, and `dropped` names each dropped element once.
- A `SFERA_G2B_EventMessage` yields its whole `G2B_EventPayload` as one AuxiliaryJourneyFile. A JourneyProfile inside it stays there.
- A lifted JourneyFile is a standalone UTF-8 document without the message header. It carries the namespace declarations in scope on it in the message.
- Import names each lifted file:
  - A SegmentProfile or a TrainCharacteristics gets `<root>_<id>_v<major>.<minor>.xml`. Without a minor version, the name has no `.<minor>`.
  - A SegmentProfile or a TrainCharacteristics without its id or major version gets `<root>_<SourceFile name>`.
  - A JourneyProfile gets `JourneyProfile_<operational train number>_v<JP_Version>.xml`.
  - Any other lifted file, and a JourneyProfile without a train number, gets the SourceFile name. When the message yields more than one such file, each gets `_<n>` before the extension.
  - A character that a file name cannot hold, such as `/`, becomes `_`.
- A JourneyProfile with `JP_Status` `Invalid` or `Unavailable` and a SegmentProfile with `SP_Status` `Invalid` become SkippedFiles, both as a BareSourceFile and lifted from a message.

The result is `{ kind: 'yielded', root, journeyFiles, skippedFiles, dropped, sferaVersion? }`, or `{ kind: 'skipped', root?, reason, sferaVersion? }` when the SourceFile yields nothing. The reason is one of these:

- `notWellFormed`: the file is not XML.
- `unsupportedRoot`: the root is not an AcceptedRoot.
- `errorReply`: the reply's `G2B_MessageResponse` has `result="ERROR"`. The reason carries the `errorCode` of its first `G2B_Error`, if there is one. The reply yields nothing, also when it carries JourneyFiles.
- `noJourneyFiles`: the message yields neither a JourneyFile nor a SkippedFile.

`sferaVersion` is the `SFERA_version` of the message header. Only a message states one.

## What a diagnostic contains

Every diagnostic has these fields:

- `key`: the key of the document with the problem, or `null` for a diagnostic about the Journey file set as a whole.
- `ruleId`: the check that reported it, one of `well-formedness`, `accepted-root`, `schema-validation`, `segment-profile-reference-match`, `version-integer`, `segment-profile-referenced`, `timing-point-constraints-match`, `timing-point-id-unique`, `physical-signal-id-unique` and `journey-profile-present`.
- `severity`: `error`, or `warning` for content that is likely a mistake but leaves the Journey file set usable. Only `segment-profile-referenced` and `journey-profile-present` report warnings. A warning must not block the export.
- `message`: what is wrong. The well-formedness check and schema validation give the English text of the engine, libxml2. The accepted-root check and the domain rules give Sfera Explorer wording.

A diagnostic with a key also has a `line`, the line of the problem, starting at 1. A `journey-profile-present` diagnostic has `key: null` and no `line` or `path`, because the problem belongs to no document. Every other kind of diagnostic always has a key. [ADR 0006](./docs/adr/0006-a-journey-diagnostic-has-a-null-key.md) records this.

A diagnostic can also have a `hint`, which says in Sfera Explorer wording what to change. The next section lists the problems that get one.

A diagnostic from the well-formedness check also has a `column`, starting at 1. A diagnostic from schema validation or a domain rule other than `journey-profile-present` has a `path` instead, the XPath of the element with the problem. For a problem with an attribute, the path names the element that has the attribute. A domain rule writes the path in the same form as schema validation. For all checks except the well-formedness check, `line` is the line where the start tag of the element ends.

## Hints

A hint is a sentence that says what to change to resolve one diagnostic. It names the element or the attribute involved, and the allowed elements, values, pattern or bound. A hint does not replace the `message`.

A diagnostic from a domain rule always has a hint:

- `segment-profile-reference-match`: when the Journey file set has no SegmentProfile with the `SP_ID`, the hint says to add the SegmentProfile in the version of the reference, or to correct the reference. When the Journey file set has the `SP_ID` in other versions, the message lists them, and the hint says to change the versions of the reference or to add the missing version.
- `version-integer`: the hint names the attribute and says to write it as digits only.
- `segment-profile-referenced`: when the Journey file set references no SegmentProfile with the `SP_ID`, the hint says to add a SegmentProfileReference in the version of the SegmentProfile to a JourneyProfile, or to remove the SegmentProfile from the Journey file set. When the Journey file set references the `SP_ID` in other versions, the message lists them, and the hint says to change the versions of the SegmentProfile or of the reference so that they match, or to remove the SegmentProfile.
- `timing-point-constraints-match`: for a `TP_ID` that the SegmentProfile does not have, the hint says to correct the `TP_ID` of the `TP_ID_Reference` or to add the TimingPoint to the SegmentProfile. For a repeated constraint, the message names the line of the first one, and the hint says to remove the constraint or to model the second pass of the train in its own SegmentProfile.
- `timing-point-id-unique`: the message names the line of the first TimingPoint with the `TP_ID`, and the hint says to give the TimingPoint a `TP_ID` that no other TimingPoint of the SegmentProfile has.
- `physical-signal-id-unique`: the message names the line of the first Signal with the `signal_ID_Physical`, and the hint says to give the Signal a `signal_ID_Physical` that no other Signal of the SegmentProfile has.
- `journey-profile-present`: the hint says to add a JourneyProfile that references the SegmentProfiles of the Journey file set.

An `accepted-root` diagnostic always has a hint. The hint lists the seven AcceptedRoots and says that an AcceptedRoot has no namespace. It is the same for every root that is not accepted, because lint does not guess which root the user meant.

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

The limitation applies to elements and attributes whose type is one of these three types or a type derived from them. A derived type with a pattern, such as `UTCDateTimeType` in the SFERA XSD, is not affected, so the `datePublished` attribute of a SegmentProfile passes with whitespace around its value. The test in `test/known-limitations.test.ts` pins this. It fails when libxml2 fixes the problem.

### Children after an unexpected child are not checked

When an element has a child that the XSD does not allow there, libxml2 reports that child and does not check the remaining children of that element. A problem in a later child gives no diagnostic until the user fixes the reported child and runs lint again. Other elements in the document are still checked.

### Other differences

- libxml2 implements XSD 1.0. The SFERA XSD declares XSD 1.1 but uses no construct from it. XSD 1.0 rejects the year `0000` and the float value `+INF`, which XSD 1.1 allows.
- Past line 65 535, lint counts the line of an element in the bytes itself. Where it cannot find the element, the diagnostic keeps an approximate line and does not say so. [ADR 0003](./docs/adr/0003-count-lines-past-65535-in-the-bytes.md) lists the cases.
