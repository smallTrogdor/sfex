# Journey editor: edit sidebar

Part of the [Journey editor spec](./overview.md). Editing and deleting the selected JourneyPoint in the sidebar.

## User Stories

### Editing

22. As a test-team member, I want to select a JourneyPoint and edit it in a sidebar, so that the list stays visible while I edit.
23. As a test-team member, I want to edit the name, abbreviation, country code and primary location code of a Service Point, so that it matches the location I test.
24. As a test-team member, I want to set stop, skip or pass for a Service Point, so that the JourneyProfile constraint matches my test case.
25. As a test-team member, I want a changed location code to change in the TimingPoint and in the TAF_TAP_Location of its Service Point, and nowhere else, so that a switchback station in another SegmentProfile stays as it is.
26. As a test-team member, I want a location code that another TAF_TAP_Location or TimingPoint of the same SegmentProfile already uses to be refused with a message, so that a code is unique within a SegmentProfile. The same code in another SegmentProfile is accepted.
27. As a test-team member, I want to edit the Signal name, so that signals carry the names of my test track.
28. As a test-team member, I want to choose signal functions with a multi-select that autocompletes from the values the SFERA XSD allows, so that I pick only valid functions.
29. As a test-team member, I want to type a location for a Service Point or Signal in the edit sidebar, so that I can place it at an exact metre. The Row shows no location; the sidebar is the only place that shows and edits it.
30. As a test-team member, I want to edit the TP_ID of a Service Point, so that I can correct a duplicate TP_ID. The edit changes only that TimingPoint and the constraint of its Row. A TP_ID that the same SegmentProfile already uses is refused with a message. The form says how often the TP_ID occurs in the Journey when it occurs more than once.

### Kilometre references

73. As a test-team member, I want the edit sidebar to show the Kilometre references as chips, where Enter adds one, the x removes one and a click on a chip's text puts its value back into the input for editing, so that I can correct a kilometre without retyping it. The file changes only on Enter.
74. As a test-team member, I want a typed Kilometre reference written exactly as typed and to change nothing else, neither the location nor the order, so that das_client shows my value and the Journey stays as it was.

### Deleting

49. As a test-team member, I want to delete a Service Point, so that I can remove a stop from the test journey.
50. As a test-team member, I want deleting a Service Point to remove its TimingPoint and its JourneyProfile constraint, and its TAF_TAP_Location when no other TimingPoint of the same SegmentProfile refers to it, so that no orphan remains.
51. As a test-team member, I want to delete a Signal, so that I can remove it from the test track.

<!-- The story numbers jump here. -->

78. As a test-team member, I want a deleted JourneyPoint to take its reference points with it, unless another JourneyPoint at the same location shares them, so that no stale kilometre stays in the file.

## Implementation Decisions

### Editing

- The TP_ID edit changes the TimingPoint and the TimingPointConstraints of the Row. It is refused when another TimingPoint of the SegmentProfile or another TimingPointConstraints of the SegmentProfileReference has the TP_ID. The same TP_ID in another SegmentProfile is allowed, as at a switchback. The key of the Row changes with the TP_ID, and the selection follows it. Unmodeled content keeps the old TP_ID; lint reports it in #113 and #114.
- The edit sidebar shows a chip group "Kilometre references" and the Location field. Enter on the input writes a new reference point at the JourneyPoint's location with the typed `kmRef`. The x on a chip removes that reference point. A click on a chip's text removes the chip and puts its value in the input with focus; nothing changes until Enter. A value that is not a number is refused. There is no maximum. The store command is `setKilometreReferences(key, values)`: it replaces the list, keeping the reference points of values that stay, and changes no location.
- Typing a location sets it, rounded to 0.1 m, without moving the JourneyPoint to another SegmentProfile, and raises SP_Length to it when it lies beyond. Typing never runs a Redistribution. A later drag replaces the typed location.
- Clearing a Service Point name removes the `teltsi_PrimaryLocationName` element.

### Deleting

- The user deletes with a destructive button at the bottom of the edit sidebar, or with the Delete key on a focused Row. Both open the same confirmation. The Row has no delete button.
- A Lyne dialog asks before every delete and names the JourneyPoint, for example "Delete Service Point Bachtal?". It names no location and no kilometre. A delete cannot be undone.
- When the TAF_TAP_Location stays because another TimingPoint of the SegmentProfile refers to it, the dialog says so in one line, for example "The location CH 00001 stays, because Gleisdreieck in SP_LONG still uses it." No message follows the delete.
- Deleting a Service Point removes the `TimingPointConstraints` of its Row.
- The TimingPoint goes with the last constraint on it: it is removed when no `TimingPointConstraints` in the SegmentProfileReference of its SegmentProfile references its TP_ID any more.
- Only that SegmentProfileReference counts. The same TP_ID in another SegmentProfile is another Service Point, and it stays.
- When the TimingPoint is removed, its TAF_TAP_Location is removed too, unless another TimingPoint of the same SegmentProfile refers to it by country code and primary location code. TimingPoints without a constraint count too, so a delete never leaves a TimingPoint that refers to nothing. A TimingPoint in another SegmentProfile with the same code refers to its own TAF_TAP_Location and does not count.
- Only TimingPoints count as references. A `To_TAF_TAP_Location` or other content the editor does not model may be left dangling, and lint reports it.
- A Service Point whose TAF_TAP_Location was not found can be deleted. The delete removes its constraint and, if it was the last one, its TimingPoint.
- Deleting a Signal removes its `Signal` element.
- Deleting a JourneyPoint removes the KilometreReferencePoints at its location, unless another JourneyPoint of the SegmentProfile sits at that location.
- Containers left empty, such as `SP_Points`, `SP_Areas` or a SegmentProfileReference without constraints, stay. Removing a SegmentProfile belongs to the Segment view.
- After a delete the sidebar closes, the selection and the search highlight clear, and focus moves to the next Row, or to the previous Row when the deleted Row was last. A polite live region announces it, for example "Deleted Signal S2".
- Delete is not available while a ghost row is being placed.
- The store command is `deleteJourneyPoint(key)`. An unknown key changes nothing.
