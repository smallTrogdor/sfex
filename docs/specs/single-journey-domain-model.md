> Superseded by #41. The client keeps the XML documents as its state, as ADR 0001 records, and a JourneyProfile references each SegmentProfile at most once.

## Problem Statement

The test team needs Sfera Explorer to support building Journey file sets that can eventually be exported as SFERA XML files. The app currently contains an Angular/Lyne demonstration, but no domain model for them.

The first step is not a complete representation of the SFERA XSD. It is a small structural model of one Journey file set: its JourneyProfile, SegmentProfiles, TrainCharacteristics, and the references connecting them. Definitions and references must retain identifiers and major/minor versions so that a later validator can determine whether the SegmentProfile and TrainCharacteristics files required by a JourneyProfile are present with the expected versions.

The editor must also represent incomplete work without rejecting a Journey file set merely because JourneyFiles or references have not yet been completed.

## Solution

Introduce a domain model of one Journey file set that keeps the JourneyProfile separate from its SegmentProfile and TrainCharacteristics definitions while preserving the XML reference hierarchy.

A Journey file set contains exactly one JourneyProfile, a collection of SegmentProfiles, and a collection of TrainCharacteristics. The JourneyProfile contains an ordered collection of SegmentProfileReferences. Each SegmentProfileReference contains its own collection of TrainCharacteristicsRefs. Definitions belong exclusively to the Journey file set being edited; there is no workspace of several Journey file sets and no shared library of SegmentProfiles or TrainCharacteristics.

Each SegmentProfile, TrainCharacteristics definition, and corresponding reference can carry an identifier, major version, and minor version. Other contents of the JourneyFiles and XML requirements remain outside this increment. Incomplete and unresolved references are representable; validation is deferred.

## User Stories

1. As a test-team member, I want one Journey file set to contain all the JourneyFiles I am working on, so that I can reason about one Journey at a time.
2. As a test-team member, I want each Journey file set to contain exactly one JourneyProfile, so that the route description has a clear home.
3. As a test-team member, I want SegmentProfile definitions to be separate from their references, so that the model reflects the distinction between SegmentProfile files and their use in the JourneyProfile.
4. As a test-team member, I want TrainCharacteristics definitions to be separate from their references, so that train-property files are represented independently of their application in the Journey.
5. As a test-team member, I want the Journey file set to contain its SegmentProfile definitions, so that the definitions needed for this Journey are kept together.
6. As a test-team member, I want the Journey file set to contain its TrainCharacteristics definitions, so that the train-property definitions needed for this Journey are kept together.
7. As a test-team member, I want SegmentProfileReferences to preserve their order, so that the route is represented in traversal order.
8. As a test-team member, I want each segment occurrence to have its own TrainCharacteristicsRefs, so that references remain attached to the appropriate part of the Journey.
9. As a test-team member, I want a segment reference to support no TrainCharacteristicsRefs, so that segments without a new TrainCharacteristicsRef can be represented.
10. As a test-team member, I want a segment reference to support multiple TrainCharacteristicsRefs, so that the model does not impose a one-reference limit absent from the XML structure.
11. As a test-team member, I want SegmentProfile definitions and references to retain their identifiers, so that later validation can relate requested SegmentProfiles to available definitions.
12. As a test-team member, I want SegmentProfile definitions and references to retain major and minor versions, so that later validation can distinguish different versions of the same SegmentProfile.
13. As a test-team member, I want TrainCharacteristics definitions and references to retain their identifiers and both versions, so that later validation has the same information for train-property files.
14. As a test-team member, I want a JourneyProfile with no segment references yet, so that I can start with an empty Journey file set.
15. As a test-team member, I want to retain a reference before its corresponding definition exists, so that I can build the Journey file set incrementally.
16. As a test-team member, I want to leave identifiers or versions unspecified while drafting, so that the model does not force me to invent values before I know them.
17. As a test-team member, I want definitions without signals, timing points, or train-property payloads at this stage, so that establishing the structural model does not require implementing the full XSD.
18. As a test-team member, I want empty collections to be usable immediately in a new Journey file set, so that downstream editing code does not need to invent the initial structural shape.
19. As a maintainer, I want the domain model to be independent of Angular components and XML tooling, so that future editing, import/export, and validation can use the same structural contract.

## Implementation Decisions

- Introduce one cohesive, framework-independent TypeScript domain module with a public contract for the Journey file set, JourneyProfile, SegmentProfile, SegmentProfileReference, TrainCharacteristics, and TrainCharacteristicsRef.
- The Journey file set is the editing boundary. It contains one JourneyProfile and collections of SegmentProfile and TrainCharacteristics definitions. Do not introduce a workspace of several Journey file sets, a shared catalog, or references across Journey file sets.
- JourneyProfile contains an ordered array of SegmentProfileReferences, not embedded SegmentProfile definitions.
- SegmentProfileReference contains an array of TrainCharacteristicsRefs. TrainCharacteristicsRefs do not belong directly to JourneyProfile or to a SegmentProfile definition.
- Keep reference arrays as arrays, preserving order and repeated occurrences. Do not use a set or a dictionary that collapses references to the same definition.
- SegmentProfile definitions carry an optional ID, optional major version, and optional minor version. Their references carry the corresponding optional target ID and versions.
- TrainCharacteristics definitions and references carry the equivalent optional identity/version fields.
- Use strings for IDs and major/minor versions, consistent with the corresponding XSD attribute types. Preserve supplied values without numeric conversion or automatic version defaults.
- Retain SFERA identifiers rather than introducing a second app-local identity scheme. References retain requested identity/version values; they do not merely hold pointers to definition objects.
- Identity/version fields are the deliberate exception to deferring other XML attributes. Do not add JourneyProfile status/version, train identification, segment direction, TrainCharacteristicsRef locations, zones, responsible-company identifiers, or the payloads of SegmentProfiles and TrainCharacteristics in this increment.
- Allow incomplete definitions, incomplete references, and references to absent definitions. Do not enforce referential completeness or XSD validity during construction.
- Keep collection fields present, using empty arrays when there are no entries. Optional draft values should remain absent rather than being populated with fabricated XML values.
- Proposed small public creation API: a factory for an empty Journey file set that initializes one JourneyProfile and all required empty collections. Each call must return independent data rather than shared mutable arrays.
- No resolution, mutation-service, repository, or validation API is needed for this structural increment. Domain types and the small creation API are sufficient.
- Include the settled domain glossary with the implementation and use its terminology consistently. No ADR is required for this small, readily reversible increment.

## Testing Decisions

- Proposed single seam: the public domain module of the Journey file set, covering its creation API and typed data contract. Confirm this seam with the user; it has not yet been explicitly approved.
- Test observable behavior and supported model shapes, not private helpers, class layout, or implementation-specific details.
- Use the existing Angular unit-test tooling backed by Vitest. Existing app tests establish the repository's describe/it/expect conventions, but their Angular TestBed and DOM setup are unnecessary for this framework-independent module.
- Test that creating an empty Journey file set produces one JourneyProfile with an empty reference array and empty definition collections.
- Test that separately created Journey file sets do not share mutable collections.
- Add type-checked representative data covering one JourneyProfile, multiple SegmentProfiles, TrainCharacteristics, and the correctly nested references. Use the public types without casts that bypass the contract.
- Cover ordered and repeated SegmentProfileReferences, and zero or multiple TrainCharacteristicsRefs on a segment occurrence.
- Cover IDs and both versions on definitions and references, retaining string values unchanged.
- Cover incomplete identity/version fields and references whose target definitions are absent. These cases must remain representable, not be turned into validation failures.
- Use the supplied train 1513 example as structural prior art: twenty segment references and definitions, with one TrainCharacteristicsRef on the first segment reference. A compact synthetic example is sufficient for most tests; do not copy the full XML fixture into the repository merely to test model structure.
- Distinguish compile-time contract checks from runtime behavior tests. Plain object construction alone does not prove runtime resolution or validation; neither feature is being implemented.
- Run the repository's build, tests, lint, and formatting checks. Ensure typed test examples are actually type-checked rather than relying solely on test transpilation.

## Out of Scope

- XML import, export, serialization, parsing, or file naming.
- UI changes, Angular state management, and integration with the existing demo.
- Persistence, browser storage, server communication, or shared libraries of SegmentProfiles or TrainCharacteristics.
- Several Journey file sets in an editing workspace, or reuse of a SegmentProfile or TrainCharacteristics across them.
- Reference resolution and validation that JourneyFiles are present, version compatibility, duplicate identities, or missing values.
- XSD linting and production of fully valid SFERA documents.
- TrainIdentification, operational train number, company/zone identity, JourneyProfile metadata, and other required XML elements or attributes beyond the retained IDs and versions of SegmentProfiles and TrainCharacteristics.
- Segment payloads such as signals, timing points, areas, lengths, and speed restrictions.
- TrainCharacteristics payloads such as train length, speed, weight, or braking properties.
- TrainCharacteristicsRef locations, timing-point zones, local overrides, and calculations of which characteristics apply along the route.
- Alternative itineraries, protocol messages, and the rest of the SFERA XSD.
- Changes to the published SFERA XSD.

## Further Notes

The XML hierarchy was checked against the repository's SFERA v3.00 XSD and the supplied train 1513 example. In particular, TrainCharacteristicsRef is nested inside SegmentProfileReference. The TrainCharacteristics definition is a separate document.

The user explicitly corrected an earlier proposal for shared definitions across several Journey file sets. That proposal is withdrawn and must not reappear in the implementation.

The user explicitly requested both major and minor versions because later validation must check that the SegmentProfiles and TrainCharacteristics the JourneyProfile references are present in the JourneyFiles. This increment preserves that information without implementing the validator. Exact matching rules, omitted-minor-version semantics, and the additional protocol identity fields must be settled when validation is designed; do not silently invent those rules now.

The framework-independent module, string representation of versions, and the factory for an empty Journey file set are implementation proposals synthesized from the discussion, not additional user-confirmed design decisions. The domain scope and XML relationships are settled.

UIC's SFERA XSD must remain unmodified. Project documentation must use original wording rather than copying specification text or XSD annotations.

Publication target: a GitHub issue in smallTrogdor/sfex labelled ready-for-agent.

A later design session settled that a JourneyProfile refers to each SegmentProfile at most once, and #110 removed the story that asked for repeated references. A train that passes one place twice, such as at a switchback, passes it in two SegmentProfiles. The reference arrays still keep repeated occurrences, so that a file with a repeated reference stays representable and lint can report it. No view or edit has to support a repeated SegmentProfile.
