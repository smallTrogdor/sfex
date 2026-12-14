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

## User Stories

### Upload and export

1. As a test-team member, I want to upload the JourneyProfile, SegmentProfile and TrainCharacteristics files of one journey at once, so that I can start editing.
2. As a test-team member, I want bare Journey files to be accepted, so that I can upload the files I already have.
3. As a test-team member, I want a file that is not well-formed XML to be skipped with a notice, so that one broken file does not block the others.
4. As a test-team member, I want a file with an unsupported root element to be skipped with a notice, so that I know why it is missing.
5. Moved to lint as #42: a JourneyProfile that references a SegmentProfile I did not upload.
6. Moved to lint as #43: a SegmentProfile that the JourneyProfile does not reference.
7. Moved to lint as #44: a JourneyProfile that constrains a TimingPoint its SegmentProfile does not contain.
8. As a test-team member, I want to export every file of the journey as one zip file, so that I can use the edited files in tests.
9. As a test-team member, I want exported files to keep their original file names, so that I can replace the originals.
10. As a test-team member, I want everything the editor does not model to stay unchanged in the export, so that I can trust the editor with real files.
11. As a test-team member, I want an untouched file to export with the same content it had on upload, so that I can trust the export. Start tags that span several lines may come out on one line.

### Journey view

12. As a test-team member, I want to see all Service Points and Signals of the journey in one list, so that I can read the journey top to bottom.
13. As a test-team member, I want JourneyPoints ordered by the SegmentProfileReference order of the JourneyProfile and then by location, so that the list follows the train.
14. As a test-team member, I want JourneyPoints at the same location to keep their order from the files, so that the order is stable.
15. As a test-team member, I want each Service Point to show its Kilometre reference, name, abbreviation and stop, skip or pass instruction, so that I can check it without opening it.
16. As a test-team member, I want each Signal to show its Kilometre reference, Signal name and functions, so that I can check it without opening it.
17. As a test-team member, I want JourneyPoints without a SegmentProfile column, so that the list stays about the journey. The Segment view shows the SegmentProfiles.
18. As a test-team member, I want a TimingPoint without a JourneyProfile constraint to stay hidden, because it is not a Service Point of this journey.

### Search

19. As a test-team member, I want to search for a Service Point or Signal by name, so that I can find it in a long journey.
20. As a test-team member, I want search to match the abbreviation, the location code, the TP_ID and the Signal name too, so that I can find JourneyPoints by any identifier I know.
21. As a test-team member, I want a search result to take me to the matching JourneyPoint, so that I can edit it right away.

### Editing in the sidebar

22. As a test-team member, I want to select a JourneyPoint and edit it in a sidebar, so that the list stays visible while I edit.
23. As a test-team member, I want to edit the name, abbreviation, country code and primary location code of a Service Point, so that it matches the location I test.
24. As a test-team member, I want to set stop, skip or pass for a Service Point, so that the JourneyProfile constraint matches my test case.
25. As a test-team member, I want a changed location code to change in the TimingPoint and in the TAF_TAP_Location of its Service Point, and nowhere else, so that a switchback station in another SegmentProfile stays as it is.
26. As a test-team member, I want a location code that another TAF_TAP_Location or TimingPoint of the same SegmentProfile already uses to be refused with a message, so that a code is unique within a SegmentProfile. The same code in another SegmentProfile is accepted.
27. As a test-team member, I want to edit the Signal name, so that signals carry the names of my test track.
28. As a test-team member, I want to choose signal functions with a multi-select that autocompletes from the values the SFERA XSD allows, so that I pick only valid functions.
29. As a test-team member, I want to type a location for a Service Point or Signal in the edit sidebar, so that I can place it at an exact metre. The card shows no location; the sidebar is the only place that shows and edits it.
30. As a test-team member, I want to edit the TP_ID of a Service Point, so that I can correct a duplicate TP_ID. The edit changes only that TimingPoint and the constraint of its card. A TP_ID that the same SegmentProfile already uses is refused with a message. The form says how often the TP_ID occurs in the Journey when it occurs more than once.

### Adding

31. As a test-team member, I want an add action that opens a sidebar listing the JourneyPoint types I can add, so that I can start from one place.
32. As a test-team member, I want to search the JourneyPoint types in that sidebar, so that I find the right type when more types exist.
33. As a test-team member, I want to fill in every field of a new Service Point or Signal before placing it, so that I add it complete in one go.
34. As a test-team member, I want to drag the new JourneyPoint into the Journey view to place it, so that it lands where I need it.
35. As a test-team member, I want a new Service Point to get a TimingPoint, a TAF_TAP_Location and a JourneyProfile constraint in one step, so that all files change together.
36. As a test-team member, I want a new Service Point to stop by default, so that the constraint has a sensible value.
37. As a test-team member, I want a new TP_ID to be generated as `TP_` followed by 20 random letters and digits, so that it never clashes with an existing one.
38. As a test-team member, I want a new Signal to get a physical signal id of `SIG_` followed by 20 random letters and digits, so that the Signal is valid before I name it.
39. As a test-team member, I want a new Service Point to get the lowest unused five-digit primary location code, so that its location code is unique.

### Dragging and locations

40. As a test-team member, I want to drag a JourneyPoint between two other JourneyPoints, so that I can change where it is in the journey.
41. As a test-team member, I want a dropped JourneyPoint to join the SegmentProfile of the JourneyPoint above it, so that the result is predictable.
42. As a test-team member, I want a JourneyPoint dropped above the first JourneyPoint to join the first JourneyPoint's SegmentProfile, so that dropping at the top works.
43. As a test-team member, I want a dragged JourneyPoint to appear exactly where I dropped it, so that the Journey view shows the Journey I built.
44. As a test-team member, I want a JourneyPoint dragged inside its SegmentProfile to take the location slot it was dropped into, and the JourneyPoints between its old and new slot to shift one slot each, so that the set of locations in the SegmentProfile stays as TMS delivered it. SP_Length does not change.
45. As a test-team member, I want a drag to replace a location I typed earlier, so that dragging always means "put it here".
46. As a test-team member, I want a drop into a gap between two JourneyPoints at the same location to separate them, so that the tie disappears and the three sit in the order I see.
47. As a test-team member, I want a Service Point that moves to another SegmentProfile to take its TimingPoint, its TimingPointConstraints and its TAF_TAP_Location along, and a Signal its Signal element, so that nothing stays behind. The constraints go to the SegmentProfileReference of the target.
48. As a test-team member, I want a move to another SegmentProfile to be refused with a message when the target already has the TP_ID, a TAF_TAP_Location with the location code or the physical signal id, so that the files stay valid. A refused move changes nothing, and the card returns to its place.

### Deleting

49. As a test-team member, I want to delete a Service Point, so that I can remove a stop from the test journey.
50. As a test-team member, I want deleting a Service Point to remove its TimingPoint and its JourneyProfile constraint, and its TAF_TAP_Location when no other TimingPoint of the same SegmentProfile refers to it, so that no orphan remains.
51. As a test-team member, I want to delete a Signal, so that I can remove it from the test track.

### Segment view

52. As a test-team member, I want to switch on the Segment view on top of the Journey view, so that I see where each SegmentProfile starts and ends.
53. As a test-team member, I want to drag a SegmentProfile boundary, so that JourneyPoints near the boundary change SegmentProfile.
54. As a test-team member, I want to insert an empty SegmentProfile, so that I can split the journey further.
55. As a test-team member, I want to remove a SegmentProfile I inserted, so that I can simplify the journey. Removing an uploaded SegmentProfile is #64.

### Review

56. As a test-team member, I want a Review step that shows, per file, how the XML differs from what I uploaded, so that I can check my edits before export.
57. As a test-team member, I want to go back from Review to editing, so that I can fix what I find.
58. As a test-team member, I want Review to list files without changes as unchanged, so that I know they export as uploaded.

### Look and feel

59. As a test-team member, I want the editor to use Lyne components and follow the guidelines on digital.sbb.ch, so that it looks and behaves like other SBB tools.
60. As a test-team member, I want to add and move JourneyPoints without a mouse, so that the editor is accessible.

### Redistribution

61. As a test-team member, I want an added JourneyPoint, or one moved in from another SegmentProfile, to land where I dropped it, and the SegmentProfile to adapt by moving the fewest JourneyPoints it can and letting SP_Length grow, so that locations I care about stay.
62. As a test-team member, I want a JourneyPoint added between two others at distinct locations to get their midpoint, and one added below the last JourneyPoint, while room remains, the midpoint to SP_Length, so that nothing else moves.
63. As a test-team member, I want a JourneyPoint added below a last one that sits at SP_Length to land the mean distance between the SegmentProfile's JourneyPoints further, and SP_Length to grow to that location, so that nothing else moves. The mean distance is 500 m when the SegmentProfile has fewer than two JourneyPoints.
64. As a test-team member, I want a JourneyPoint added above a first one at 0 to land at 0 and the former first one to move half the way to the next, so that the SegmentProfile still starts at 0.
65. As a test-team member, I want the JourneyPoints a Redistribution moves to spread evenly between the nearest unmoved JourneyPoints or the ends of the Location range, keeping the Journey order I see, so that the result looks regular and no JourneyPoint overtakes another.
66. As a test-team member, I want a Redistribution to first raise SP_Length to the largest location of any element in the SegmentProfile file or its SegmentProfileReference, so that a file with elements beyond SP_Length is repaired before the drop lands.
67. As a test-team member, I want a delete, or a move away, from the middle of a SegmentProfile to move no other JourneyPoint, and SP_Length to shrink when the last JourneyPoint leaves, to the new last location plus the end gap the file had, but never below the largest location of any element in the file, so that the SegmentProfile stays as tight as it was. An emptied SegmentProfile keeps its SP_Length.
68. As a test-team member, I want every location and SP_Length the editor writes to be a multiple of 0.1 m, written with one decimal, so that it looks like a TMS location.
69. As a test-team member, I want a typed location above SP_Length to raise SP_Length to it, so that the client never writes a location outside the Location range. A typed location that ties with a neighbour is accepted and shown in document order until the next drop.
70. As a test-team member, I want the ghost card's preview to show the SegmentProfile the new JourneyPoint will land in, so that I know where it lands. It names no location and no kilometre.
71. As a test-team member, I want no confirmation dialog and no announcement for a drop that moved other JourneyPoints or changed SP_Length, so that dragging stays fast. The Review shows every location and SP_Length a drop changed, and the Segment view shows the new SP_Length at once.

### Kilometre references

72. As a test-team member, I want the Kilometre reference first on every card, after the marker and before the name, in a lighter font and with one decimal, so that the list reads like the journey table of das_client. A JourneyPoint with two Kilometre references shows both within the normal row height, and one without shows an empty column.
73. As a test-team member, I want the edit sidebar to show the Kilometre references as chips, where Enter adds one, the x removes one and a click on a chip's text puts its value back into the input for editing, so that I can correct a kilometre without retyping it. The file changes only on Enter.
74. As a test-team member, I want a typed Kilometre reference written exactly as typed and to change nothing else, neither the location nor the order, so that das_client shows my value and the Journey stays as it was.
75. As a test-team member, I want the reference point of a JourneyPoint to move with it on every placement, and a JourneyPoint with one Kilometre reference to get a kilometre interpolated from the reference points that did not move, so that das_client shows a plausible kilometre after every drop. A typed kilometre holds until the next placement.
76. As a test-team member, I want a JourneyPoint with two or more Kilometre references to keep their values when it moves, so that a line change I cannot derive is never overwritten.
77. As a test-team member, I want an optional Kilometre reference field in the add sidebar, so that a new JourneyPoint gets the kilometre I know. Left empty, the new JourneyPoint gets an interpolated one, or none in a SegmentProfile without reference points.
78. As a test-team member, I want a deleted JourneyPoint to take its reference points with it, unless another JourneyPoint at the same location shares them, so that no stale kilometre stays in the file.
79. As a test-team member, I want the reference points that belong to no JourneyPoint, the kilometre boards, to stay exactly where they are, so that I can trust the editor with real files.

## Implementation Decisions

### State

- The imported XML documents are the only state. Service Points and Signals are projections read from them, and each edit changes their nodes. Recorded in the client ADR "XML documents are the state, domain models are projections".
- The documents stay DOM documents in the workspace data-access module. Projections and edits live there too, because they need the DOM. Pure rules such as ordering, drop placement and ID generation live in the domain module.
- Each edit runs on copies of the documents and replaces the stored set. Earlier snapshots never change, which makes Review cheap and undo possible later.
- One workspace store, provided at the workspace shell, owns the documents. It exposes readonly signals and commands named after user intents.
- Each upload replaces the whole set of files.
- The editor skips a file only when it is not well-formed XML or its root is not the root of a Profile. It accepts every other file, also with invalid content, because fixing such files is one reason to use the editor. Lint reports invalid content. The projection shows what it can resolve and leaves out what it cannot.
- The key of a Service Point combines the SP_ID and the TP_ID, and the key of a Signal combines the SP_ID and the physical signal id. The same TP_ID in two SegmentProfiles, as at a switchback, gives two keys.
- A second TimingPoint or Signal with the same id in one SegmentProfile, or a second TimingPointConstraints on one TP_ID in one SegmentProfileReference, gets no card. The first one, in document order, gets the card, and the card does not mention the duplicate. Lint reports it in #44, #45 and #46. Editing the duplicate is in #125.
- The TP_ID edit changes the TimingPoint and the TimingPointConstraints of the card. It is refused when another TimingPoint of the SegmentProfile or another TimingPointConstraints of the SegmentProfileReference has the TP_ID. The same TP_ID in another SegmentProfile is allowed, as at a switchback. The key of the card changes with the TP_ID, and the selection follows it. Unmodeled content keeps the old TP_ID; lint reports it in #113 and #114.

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
- A drop joins the SegmentProfile of the card above, or of the card below at the top. An empty SegmentProfile and an Unresolved SegmentProfileReference receive no drop until #68.
- A drag inside one SegmentProfile is a replacement. The sorted locations of the SegmentProfile's JourneyPoints form slots. The dragged JourneyPoint leaves its slot and takes the slot of the gap it was dropped into; the JourneyPoints between the two slots shift by one. Each JourneyPoint then gets the location of its slot. SP_Length does not change. When the slot the dragged JourneyPoint lands in ties with a neighbour, the Redistribution separates the tie as if the dragged JourneyPoint were added there, without the repair step; only a separated location beyond SP_Length raises SP_Length to it, as a typed location does.
- The Redistribution runs whenever the count of JourneyPoints of a SegmentProfile changes: add, delete, move in, move out. It is one pure domain operation, `redistribute`, that takes the ordered locations, SP_Length, the floor and the change, and returns the new locations and SP_Length. Data-access applies the result to the nodes.
  - Step 1, repair: SP_Length becomes at least the floor. The floor is the largest location, startLocation or endLocation of any element in the SegmentProfile document and of any element in its SegmentProfileReference, without the elements that leave. A missing or invalid SP_Length counts as the floor.
  - Step 2, the run: the smallest contiguous run of JourneyPoints around the change whose locations can be strictly increasing in 0.1 m steps between its anchors, the nearest JourneyPoints outside the run. Between two distinct neighbours the run is the one new JourneyPoint, and it gets the midpoint rounded to 0.1 m. Otherwise the run spreads evenly between the anchors. When the run does not fit, it grows by one JourneyPoint, below the change first, then above, and tries again. A run of several JourneyPoints may occupy an end of the Location range: one that reaches the start puts its first JourneyPoint at 0, one that reaches SP_Length puts its last JourneyPoint there. A single new JourneyPoint below the last one stays free of SP_Length, as the next bullet says.
  - Growing SP_Length is cheaper than moving one more JourneyPoint. Below the last JourneyPoint, while room of at least 0.2 m remains up to SP_Length, the new one gets the midpoint to SP_Length. Else the run's JourneyPoints get the mean distance g, 2 g, ... beyond the last unmoved one, and SP_Length becomes the last of those locations. g is the mean distance between consecutive JourneyPoints of that SegmentProfile, rounded to 0.1 m, or 500 m with fewer than two JourneyPoints or when the mean is below 0.1 m.
  - A removal in the middle changes no location. When the last JourneyPoint leaves, SP_Length becomes the new last location plus the previous end gap, floored by step 1. An emptied SegmentProfile keeps its SP_Length.

### Kilometre references

- The Kilometre reference of a JourneyPoint is the `kmRef` of each `KilometreReferencePoint` whose `location` equals, as a number, the location of its TimingPoint or Signal in the same SegmentProfile, in document order. This is how das_client reads it, and client ADR 0005 records it. There is no interpolation for display: a JourneyPoint without one shows an empty column. A `kmRef` that is not a number is left out, and lint reports it.
- Those reference points are part of the JourneyPoint and go wherever it goes. A reference point at a location without a JourneyPoint, a kilometre board, is Unmodeled content.
- The Journey order is unchanged. The Kilometre reference plays no part in it.
- The card shows the Kilometre reference in a column before the marker: right-aligned, tabular numerals, a light weight, a smaller size than the name, one line per value with a line height that keeps two values within the row height, one decimal, no unit. The prototype on `prototype/50-kilometre` confirmed this layout. The delete dialog, the search hint, the ghost card and the live region name no position.
- The edit sidebar shows a chip group "Kilometre references" and the Location field. Enter on the input writes a new reference point at the JourneyPoint's location with the typed `kmRef`. The x on a chip removes that reference point. A click on a chip's text removes the chip and puts its value in the input with focus; nothing changes until Enter. A value that is not a number is refused. There is no maximum. The store command is `setKilometreReferences(key, values)`: it replaces the list, keeping the reference points of values that stay, and changes no location.
- The add sidebar has an optional "Kilometre reference" field. A filled field becomes the `kmRef` of the new JourneyPoint's reference point. An empty field means the placement rule applies.
- The placement rule runs on every change of a JourneyPoint's location: a drop, a typed location, a move to another SegmentProfile, a Segment boundary drag, a shift by the Redistribution and an add. The JourneyPoint's reference points move to the new location. A JourneyPoint with exactly one Kilometre reference, or a new JourneyPoint, gets its `kmRef` from the anchors of the target SegmentProfile: the reference points of every JourneyPoint that did not move in this edit and every kilometre board. Between two anchors at distinct locations the value is linear in the location. Beyond the first or last anchor it is extrapolated from the nearest two. With one anchor it is that value plus the distance in kilometres. With no anchor an existing reference point keeps its value and a new JourneyPoint gets none. Where two anchors share a location, a line change, the last in document order counts for locations above it and the first for locations below. The result is rounded to 0.1 m, so at most four decimals. A JourneyPoint with two or more Kilometre references keeps their values on every move.
- The placement rule is one pure domain operation that takes the anchors and the new locations of all moved JourneyPoints and returns their values, so the Redistribution computes every moved JourneyPoint from the unmoved ones in one call.
- A typed Kilometre reference holds until the next placement replaces it, as a typed location does under story 45.
- `ascending` is never read or written. Every reference point the editor creates gets `virtualMarker="true"`, as TMS writes. A moved one keeps its attributes and children.

### XML edits

- New elements go into their parent at the position the XSD sequence requires. Among siblings of the same name they go in location order, and JourneyProfile constraints follow the order of their TimingPoints.
- A new element gets the indentation of its siblings. A moved element keeps its own whitespace.
- Every location and SP_Length the client writes, computed or typed, is rounded to 0.1 m and written with one decimal. Every TMS file writes one decimal; the mock files write none, and a mixed file is accepted. A location the client does not write stays as the file states it.
- Every edit that changes a location re-inserts the TimingPoint, the Signal, the TAF_TAP_Location, the KilometreReferencePoint or the TimingPointConstraints among its same-name siblings in location order, with the insertion rule a new element uses. An element already in order does not move. A moved element keeps its own whitespace.
- A new KilometreReferencePoint goes into `SP_ContextInformation`, which is created at its XSD position when missing, with a `KM_Reference` child that carries `kmRef` and `virtualMarker="true"`. A typed `kmRef` is written as typed, a computed one with at most four decimals.
- When a Service Point moves to another SegmentProfile, its TAF_TAP_Location moves with it and keeps its offset to the TimingPoint.
- When a Service Point moves within its SegmentProfile, its TAF_TAP_Location area shifts by the same distance.
- Typing a location sets it, rounded to 0.1 m, without moving the JourneyPoint to another SegmentProfile, and raises SP_Length to it when it lies beyond. Typing never runs a Redistribution. A later drag replaces the typed location.
- Clearing a Service Point name removes the `teltsi_PrimaryLocationName` element.
- New Service Points use country code CH.
- Deleting a Service Point keeps its TAF_TAP_Location while another TimingPoint of the same SegmentProfile still refers to it.

### Deleting

- The user deletes with a destructive button at the bottom of the edit sidebar, or with the Delete key on a focused card. Both open the same confirmation. The card has no delete button.
- A Lyne dialog asks before every delete and names the JourneyPoint, for example "Delete Service Point Bachtal?". It names no location and no kilometre. A delete cannot be undone.
- When the TAF_TAP_Location stays because another TimingPoint of the SegmentProfile refers to it, the dialog says so in one line, for example "The location CH 00001 stays, because Gleisdreieck in SP_LONG still uses it." No message follows the delete.
- Deleting a Service Point removes the `TimingPointConstraints` of its card.
- The TimingPoint goes with the last constraint on it: it is removed when no `TimingPointConstraints` in the SegmentProfileReference of its SegmentProfile references its TP_ID any more.
- Only that SegmentProfileReference counts. The same TP_ID in another SegmentProfile is another Service Point, and it stays.
- When the TimingPoint is removed, its TAF_TAP_Location is removed too, unless another TimingPoint of the same SegmentProfile refers to it by country code and primary location code. TimingPoints without a constraint count too, so a delete never leaves a TimingPoint that refers to nothing. A TimingPoint in another SegmentProfile with the same code refers to its own TAF_TAP_Location and does not count.
- Only TimingPoints count as references. A `To_TAF_TAP_Location` or other content the editor does not model may be left dangling, and lint reports it.
- A Service Point whose TAF_TAP_Location was not found can be deleted. The delete removes its constraint and, if it was the last one, its TimingPoint.
- Deleting a Signal removes its `Signal` element.
- Deleting a JourneyPoint removes the KilometreReferencePoints at its location, unless another JourneyPoint of the SegmentProfile sits at that location.
- Containers left empty, such as `SP_Points`, `SP_Areas` or a SegmentProfileReference without constraints, stay. Removing a SegmentProfile belongs to the Segment view.
- After a delete the sidebar closes, the selection and the search highlight clear, and focus moves to the next card, or to the previous card when the deleted card was last. A polite live region announces it, for example "Deleted Signal S2".
- Delete is not available while a ghost card is being placed.
- The store command is `deleteJourneyPoint(key)`. An unknown key changes nothing.

### Segment view

- A "Segments" toggle button on the left edge of the card list switches the Segment view on. It is not part of the toolbar. It is off by default and stays as set until the page reloads. Switching it off only hides the layer and does not change the XML.
- With the Segment view on, the card list has a margin column on the left. Every SegmentProfile with cards has one brown side line there, from its first card to its last, in JourneyProfile order. The break between two side lines is the Segment boundary. A SegmentProfile with cards adds no row to the list.
- A label runs top to bottom along the side line. It shows `SP_Length` in bold, then `SP_Name`, then `SP_ID` in the lightest text. It stays at the top of the list while its cards scroll. A label that does not fit ends with an ellipsis, and the tooltip holds the full text.
- An empty SegmentProfile has no side line. It takes one small row at its position with the note "no JourneyPoints". A SegmentProfileReference whose SegmentProfile was not uploaded takes one with the note "not uploaded". It cannot be dragged or removed, and no neighbouring Segment boundary can be dragged across it.
- The side lines and the small rows are not part of a card drag. The ghost card counts for the side line of the SegmentProfile it would land in.
- Every label and every small row is focusable and has the accessible name "Segment boundary" followed by the `SP_ID`.

#### Moving to another SegmentProfile

- A card drag that lands in another SegmentProfile moves the JourneyPoint there, following stories 41, 42, 47 and 48. The card drag and the Segment boundary drag share one move. The store command keeps its name, `moveJourneyPoint`, and takes the key and the index after the move.
- A Service Point that moves takes its TimingPoint, its `TimingPointConstraints`, its TAF_TAP_Location and its KilometreReferencePoints along. The constraints go to the SegmentProfileReference of the target SegmentProfile, in TimingPoint order. A Signal takes its `Signal` element and its KilometreReferencePoints along. The TAF_TAP_Location always moves; a second TimingPoint in the source that referred to the same code is a defect that lint reports.
- The move is refused, and nothing changes, when the target has the TP_ID, a TAF_TAP_Location or TimingPoint with the location code, or the physical signal id. The refusal names the reason, like the location-code refusals do, and the Journey view shows it as a message under the toolbar until the next drop.
- The source runs the removal Redistribution, the target the add Redistribution.
- A moved element keeps its own whitespace, and the source file keeps everything else. Only JourneyPoints move. Content the editor does not model stays in its original SegmentProfile.

#### Dragging a Segment boundary

- Dragging the Segment boundary between SegmentProfiles A and B past k cards moves those k JourneyPoints between A and B. `SP_Length` of both stays.
- A Segment boundary moves only between its neighbouring Segment boundaries. The first Segment boundary cannot be dragged.
- Moved cards keep their order and spread evenly over the free range, rounded to whole metres. Cards moving into B spread between 0 and the location of B's first remaining card, or B's `SP_Length` when B has none. Cards moving into A spread between A's last remaining card, or 0, and A's `SP_Length`.
- With the keyboard, the user focuses a Segment boundary and moves it one card per Up or Down press as a preview. Enter applies the move and Escape cancels it. A drop or Enter changes the XML, a preview does not.
- A polite live region announces a move, for example "Moved 2 JourneyPoints to SP_SHORT".
- Segment boundaries cannot be dragged while a ghost card is being placed.
- The store command is `moveSegmentBoundary`.

#### Inserting a SegmentProfile

- An Insert SegmentProfile action sits between every two Segment boundaries, above the first and below the last. It exists only while the Segment view is on.
- It opens a sidebar form with a required `SP_Length` in whole metres greater than 0 and an optional `SP_Name`, and Insert and Abort buttons. After Insert, the new Segment boundary gets focus.
- The new SegmentProfile gets `SP_ID` of `SP_` followed by 20 random letters and digits, `SP_VersionMajor="1"`, `SP_VersionMinor="0"`, `SP_Status="Valid"` and this `SP_Zone`:

  ```xml
  <SP_Zone>
      <IM_ID>1285</IM_ID>
  </SP_Zone>
  ```

- Its file name is `SFERA_SP_<SP_ID>.xml`.
- A new SegmentProfileReference with the same `SP_ID` and versions, `SP_Direction="Nominal"` and the same `SP_Zone` goes into the JourneyProfile at the chosen position.
- The store command is `insertSegmentProfile`.

#### Removing a SegmentProfile

- Only a SegmentProfile inserted in this session has a Remove action. A SegmentProfile counts as inserted until the next upload, and an exported one that is uploaded again counts as uploaded.
- An empty inserted SegmentProfile is removed without a dialog. One with JourneyPoints asks first, for example "Remove SP_X? Its 2 JourneyPoints move to SP_LONG." Its JourneyPoints join the SegmentProfile above, or the one below when it is first.
- The remove deletes the SegmentProfile and its SegmentProfileReference.
- The store command is `removeSegmentProfile`.

#### Export

- Export leaves out an inserted SegmentProfile without JourneyPoints, and leaves its SegmentProfileReference out of the exported JourneyProfile. The editor keeps both.
- An uploaded SegmentProfile without JourneyPoints exports as usual, and the SegmentProfileReference of a SegmentProfile that was not uploaded stays.

### Modules

- **Domain:** JourneyPoint types, ordering, the Redistribution, the placement rule for Kilometre references, ID and code generation, signal function values, stop, skip or pass values.
- **Data-access:** document import, zip export with `fflate`, journey index, projections, edits, line diff for Review, workspace store.
- **Edit feature:** the Journey view, the Segment view layer, the edit sidebar, the add sidebar and search.
- **Review feature:** the per-file XML diff against the uploaded documents.
- **Shell:** the upload, edit, review, export flow.
- Feature-private UI holds the forms, the card list and the diff display. UI modules receive data through inputs and do not import data-access.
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
- TrainCharacteristics editing.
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
- **Segment view.** Decided under Segment view.
- **Review.** Review compares against the uploaded documents, so it shows the sum of all edits. If a diff against the previous Review turns out to be useful, it can be added later.
- **Typed locations.** A typed location greater than `SP_Length` raises `SP_Length`, as story 69 says. Lint still reports a file that arrives with elements beyond `SP_Length`.
- **Glossary.** The client glossary defines JourneyPoint, Service Point, Signal name, Journey view, Segment view and Review. The root glossary defines the SFERA terms both components use, Kilometre reference among them.
- **Split.** This spec is too large for one implementation. Each part needs its own grilling session before it is split into tickets. A possible order:
  1. Upload, projection and export, in #47.
  2. Journey view with the edit sidebar.
  3. Add flow.
  4. Delete, decided under Deleting.
  5. Review step.
  6. Segment view, decided under Segment view.
