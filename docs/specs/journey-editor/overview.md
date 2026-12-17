# Journey editor

## Problem Statement

The test team builds SFERA test journeys by hand. A journey consists of one JourneyProfile, its SegmentProfiles and its TrainCharacteristics, each in its own XML file. A Service Point lives in two of these files at once: the TimingPoint and the TAF_TAP_Location sit in a SegmentProfile, and the stop or pass instruction sits in the JourneyProfile. To move or add one Service Point, the team edits several files and keeps IDs, location codes and locations consistent by hand.

The das_client parses these files into a rich model for drivers. That model drops everything it does not cover, so it cannot write files back. The team needs an editor that works on Service Points and Signals and changes the XML underneath without losing anything else.

## Solution

Sfera Explorer imports bare JourneyProfile, SegmentProfile and TrainCharacteristics files and keeps the XML documents as its only state. The user works in four steps:

1. **Upload** the files of one journey.
2. **Edit**: view, search, add, edit, drag and delete Service Points and Signals.
3. **Review**: see per file how the XML differs from what was imported.
4. **Export** the edited files.

The user repeats Edit and Review as often as needed.

The Edit step has one list, the Journey view, with every JourneyPoint in journey order. The Segment view is a layer on top of it. It shows where each SegmentProfile starts and ends, and the user drags these boundaries and adds or removes SegmentProfiles there. Editing a JourneyPoint happens in a sidebar. Adding opens a sidebar where the user searches for a JourneyPoint type, fills in the complete JourneyPoint and places it.

Every edit changes the XML documents directly. Content the editor does not model stays untouched. The UI uses Lyne and follows the guidelines on digital.sbb.ch.

## Parts

The user stories and the decisions of each part are in its own file. Stories keep the numbers they had in the single file, so "story 72" names the same story as before.

| Part                                                            | Stories                            |
| --------------------------------------------------------------- | ---------------------------------- |
| [Upload and export](./upload-and-export.md)                     | 1 to 11                            |
| [Rows and columns](./rows-and-columns.md)                       | 12 to 21, 72, 80 to 85             |
| [Edit sidebar](./edit-sidebar.md)                               | 22 to 30, 49 to 51, 73, 74, 78     |
| [Add sidebar](./add-sidebar.md)                                 | 31 to 39, 70, 77                   |
| [Dragging and Redistribution](./dragging-and-redistribution.md) | 40 to 48, 61 to 69, 71, 75, 76, 79 |
| [Range views](./range-views.md)                                 | 52 to 55, 86                       |
| [Review](./review.md)                                           | 56 to 58                           |
| [Train Characteristics view](./train-characteristics-view.md)   | 87 to 147                          |

## User Stories

### Look and feel

59. As a test-team member, I want the editor to use Lyne components and follow the guidelines on digital.sbb.ch, so that it looks and behaves like other SBB tools.
60. As a test-team member, I want to add and move JourneyPoints without a mouse, so that the editor is accessible.

## Implementation Decisions

### State

- The imported XML documents are the only state. Service Points and Signals are projections read from them, and each edit changes their nodes. Recorded in the client ADR "XML documents are the state, domain models are projections".
- The documents stay DOM documents in the workspace data-access module. Projections and edits live there too, because they need the DOM. Pure rules such as ordering, drop placement and ID generation live in the domain module.
- Each edit runs on copies of the documents and replaces the stored set. Earlier snapshots never change, which makes Review cheap and undo possible later.
- One workspace store, provided at the workspace shell, owns the documents. It exposes readonly signals and commands named after user intents.
- The key of a Service Point combines the SP_ID and the TP_ID, and the key of a Signal combines the SP_ID and the physical signal id. The same TP_ID in two SegmentProfiles, as at a switchback, gives two keys.

### Domain rules

- A Service Point is one TimingPoint, the TAF_TAP_Location it refers to, the TimingPointConstraints in its SegmentProfileReference that references its TP_ID, and the KilometreReferencePoints at its location. A TimingPoint without a constraint is not shown.
- A TimingPoint finds its TAF_TAP_Location by country code and primary location code in its own SegmentProfile only, as client ADR 0004 decides. A Service Point whose SegmentProfile has no TAF_TAP_Location with its code shows as not found, and its name and abbreviation cannot be edited.
- A Signal is one Signal element in SP_Points and the KilometreReferencePoints at its location. Its Signal name is the `visualIdentifier` of its `SignalPhysicalCharacteristics`. A Signal without one shows an empty Signal name, which the user can edit. The physical signal id is never shown. It is unique within its SegmentProfile, which lint checks in #46.
- A JourneyProfile references each SegmentProfile at most once.
- JourneyPoints sort by the pair segment index, then location, then XML document order. The values are compared in turn and never merged into one number. The das_client formula `segmentIndex * 100000 + location` breaks for SegmentProfiles over 100 km.
- The prototype validated this ordering:

  ```ts
  // From the prototype on branch prototype/xml-projection.
  compare(a, b) =
    a.segmentIndex - b.segmentIndex ||
    a.location - b.location ||
    a.documentOrder - b.documentOrder;
  ```

- A Location range runs from 0 to SP_Length, both included. Its start is fixed at 0 and only SP_Length moves, as client ADR 0003 decides. Locations have a resolution of 0.1 m.

### XML edits

- New elements go into their parent at the position the XSD sequence requires. Among siblings of the same name they go in location order, and JourneyProfile constraints follow the order of their TimingPoints.
- A new element gets the indentation of its siblings. A moved element keeps its own whitespace.
- Every location and SP_Length the client writes, computed or typed, is rounded to 0.1 m and written with one decimal. Every TMS file writes one decimal; the mock files write none, and a mixed file is accepted. A location the client does not write stays as the file states it.
- Every edit that changes a location re-inserts the TimingPoint, the Signal, the TAF_TAP_Location, the KilometreReferencePoint or the TimingPointConstraints among its same-name siblings in location order, with the insertion rule a new element uses. An element already in order does not move. A moved element keeps its own whitespace.
- A new KilometreReferencePoint goes into `SP_ContextInformation`, which is created at its XSD position when missing, with a `KM_Reference` child that carries `kmRef` and `virtualMarker="true"`. A typed `kmRef` is written as typed, a computed one with at most four decimals.
- When a Service Point moves to another SegmentProfile, its TAF_TAP_Location moves with it and keeps its offset to the TimingPoint.
- When a Service Point moves within its SegmentProfile, its TAF_TAP_Location area shifts by the same distance.
- Deleting a Service Point keeps its TAF_TAP_Location while another TimingPoint of the same SegmentProfile still refers to it.

### Modules

- **Domain:** JourneyPoint types, ordering, the Redistribution, the placement rule for Kilometre references, ID and code generation, signal function values, stop, skip or pass values.
- **Data-access:** document import, zip export with `fflate`, journey index, projections, edits, line diff for Review, workspace store.
- **Edit feature:** the Journey view, the Range views with the Segment view, the edit sidebar, the add sidebar and search.
- **Review feature:** the per-file XML diff against the uploaded documents.
- **Shell:** the upload, edit, review, export flow.
- Feature-private UI holds the forms, the list of Rows and the diff display. UI modules receive data through inputs and do not import data-access.
- Drag and drop uses the Angular CDK. Forms, buttons, autocomplete, chips and sidebars use Lyne.

## Testing Decisions

- A good test drives a public seam and checks what a user would see: JourneyPoints of the projection, or the serialized XML of a file. It does not check private helpers or DOM node structure.
- **Seam 1, the workspace store.** Tests load sample files, call store commands such as dropping, assigning, updating and deleting, and assert on the projection and on the serialized files. This seam covers import, projection, edits, serialization and the diff together.
- **Seam 2, the domain module.** Tests cover ordering, the Redistribution and ID generation as pure functions. The Redistribution tests cover the midpoint, a tie run, a run from 0, the growth of SP_Length, the growth of the run when it does not fit, the default mean distance, the removal at the end and the floor. The placement rule for Kilometre references is tested between two anchors, on a descending line, beyond the ends, with one anchor, with none, at a line change where two anchors share a location, and for the rounding to 0.1 m.
- Sample files for the Kilometre reference: a descending line with kilometre boards, a line change between two boards, a station with two reference points at one location, a SegmentProfile without reference points, and a TMS-style file whose reference points are unsorted in document order. The sample Journey of `prototype/50-kilometre` is prior art.
- Store tests run in the Vitest browser runner the client already uses, because they need DOMParser and XMLSerializer.
- The test seams are confirmed: the workspace store and the domain module.
- Synthetic sample files ship with the tests, and the app ships none. They cover a TimingPoint whose own SegmentProfile has no TAF_TAP_Location with its code while another SegmentProfile has one, a TimingPoint without a constraint, a Signal without a visual identifier, and content the editor does not model. They validate against the SFERA XSD. Two more files cover a file that is not well-formed and a file with an unsupported root. Kaltbrunn from the das_client mock scenario 2029_GD_SG, with its speed tables shortened, joins them: it has a TimingPoint and a Signal tied at 0, and a Signal and Unmodeled content beyond SP_Length.
- A round-trip test exports every untouched sample file and compares it with its upload.
- Component tests stay thin: the shell composes the flow, and features render the projection.

## Out of Scope

- SFERA messages and event wrappers on import or export. Bare Journey files only for now.
- JourneyPoint types other than Service Points and Signals.
- Editing the identity or the child elements of a TrainCharacteristics. Its values are in [Train Characteristics view](./train-characteristics-view.md).
- Running lint on the edited documents. The documents are ready for it, but integration is a later step.
- Undo and redo.
- A JourneyProfile that references one SegmentProfile more than once.
- Several journeys in one workspace. An upload has one JourneyProfile, any number of SegmentProfiles and one TrainCharacteristics file.
- Persistence between sessions.
- `SP_Direction`. Every SegmentProfileReference is treated as `Nominal`.
- Review of SegmentProfiles inserted or removed in the editor.
- Removing an uploaded SegmentProfile, in #64.
- Editing a second TimingPoint, TimingPointConstraints or Signal with the same id in one SegmentProfile, in #125.

## Further Notes

- **Prototype.** The branch `prototype/xml-projection` holds a working prototype of the projections, edits, ordering and samples. It is reference only. Each step writes its code new, and the branch is not merged.
- **Kilometre prototype.** The branch `prototype/50-kilometre` holds three UI variants of the Kilometre reference on the Journey view, switched by `?variant=`. Variant B, the kilometre first in a lighter font with chips in the edit sidebar, won on 2026-12-14; A, the kilometre in the old location column, and C, a kilometre axis in the margin, lost. Reference only, not merged. Decided in #50.
- **Formatting fidelity.** A DOM round trip keeps all content but joins start tags that span several lines into one line. This normalization is accepted. A parser that keeps the source text of untouched elements is only worth building if these diffs bother the team, at roughly 5 to 8 days.
- **Row prototype.** The branch `prototype/journey-card-das-layout` holds three UI variants of the Journey view after das_client, switched by `?variant=`: A, the cards with new typography, B, the rows of the das_client table, and C, a card per Service Point with Signals as lines between. B won on 2026-12-14. The branch `prototype/journey-card-das-table` holds B on its own with two variants of the Signal name: A, on the right, won, and B, on the left after the functions, lost. Reference only, not merged.
- **Segment view.** Decided in [Range views](./range-views.md).
- **Train Characteristics view.** Decided in [Train Characteristics view](./train-characteristics-view.md). The branch `prototype/tc-tab` holds its prototype. Reference only, not merged.
- **Review.** Review compares against the uploaded documents, so it shows the sum of all edits. If a diff against the previous Review turns out to be useful, it can be added later.
- **Typed locations.** A typed location greater than `SP_Length` raises `SP_Length`, as story 69 says. Lint still reports a file that arrives with elements beyond `SP_Length`.
- **Glossary.** The client glossary defines JourneyPoint, Service Point, Signal name, Journey view, Row, Journey pearl chain, Range view, Range line, Segment view, Train Characteristics view, TrainCharacteristics boundary and Review. The root glossary defines the SFERA terms both components use, Kilometre reference among them.
