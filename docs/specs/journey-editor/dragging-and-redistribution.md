# Journey editor: dragging and Redistribution

Part of the [Journey editor spec](./overview.md). What a drop does to locations, SP_Length and Kilometre references.

## User Stories

### Dragging and locations

40. As a test-team member, I want to drag a JourneyPoint between two other JourneyPoints, so that I can change where it is in the journey.
41. As a test-team member, I want a dropped JourneyPoint to join the SegmentProfile of the JourneyPoint above it, so that the result is predictable.
42. As a test-team member, I want a JourneyPoint dropped above the first JourneyPoint to join the first JourneyPoint's SegmentProfile, so that dropping at the top works.
43. As a test-team member, I want a dragged JourneyPoint to appear exactly where I dropped it, so that the Journey view shows the Journey I built.
44. As a test-team member, I want a JourneyPoint dragged inside its SegmentProfile to take the location slot it was dropped into, and the JourneyPoints between its old and new slot to shift one slot each, so that the set of locations in the SegmentProfile stays as TMS delivered it. SP_Length does not change.
45. As a test-team member, I want a drag to replace a location I typed earlier, so that dragging always means "put it here".
46. As a test-team member, I want a drop into a gap between two JourneyPoints at the same location to separate them, so that the tie disappears and the three sit in the order I see.
47. As a test-team member, I want a Service Point that moves to another SegmentProfile to take its TimingPoint, its TimingPointConstraints and its TAF_TAP_Location along, and a Signal its Signal element, so that nothing stays behind. The constraints go to the SegmentProfileReference of the target.
48. As a test-team member, I want a move to another SegmentProfile to be refused with a message when the target already has the TP_ID, a TAF_TAP_Location with the location code or the physical signal id, so that the files stay valid. A refused move changes nothing, and the Row returns to its place.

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

<!-- The story numbers jump here. -->

71. As a test-team member, I want no confirmation dialog and no announcement for a drop that moved other JourneyPoints or changed SP_Length, so that dragging stays fast. The Review shows every location and SP_Length a drop changed, and the Segment view shows the new SP_Length at once.

### Kilometre references

75. As a test-team member, I want the reference point of a JourneyPoint to move with it on every placement, and a JourneyPoint with one Kilometre reference to get a kilometre interpolated from the reference points that did not move, so that das_client shows a plausible kilometre after every drop. A typed kilometre holds until the next placement.
76. As a test-team member, I want a JourneyPoint with two or more Kilometre references to keep their values when it moves, so that a line change I cannot derive is never overwritten.

<!-- The story numbers jump here. -->

79. As a test-team member, I want the reference points that belong to no JourneyPoint, the kilometre boards, to stay exactly where they are, so that I can trust the editor with real files.

## Implementation Decisions

- A drop joins the SegmentProfile of the Row above, or of the Row below at the top. An empty SegmentProfile and an Unresolved SegmentProfileReference receive no drop until #68.
- A drag inside one SegmentProfile is a replacement. The sorted locations of the SegmentProfile's JourneyPoints form slots. The dragged JourneyPoint leaves its slot and takes the slot of the gap it was dropped into; the JourneyPoints between the two slots shift by one. Each JourneyPoint then gets the location of its slot. SP_Length does not change. When the slot the dragged JourneyPoint lands in ties with a neighbour, the Redistribution separates the tie as if the dragged JourneyPoint were added there, without the repair step; only a separated location beyond SP_Length raises SP_Length to it, as a typed location does.
- The Redistribution runs whenever the count of JourneyPoints of a SegmentProfile changes: add, delete, move in, move out. It is one pure domain operation, `redistribute`, that takes the ordered locations, SP_Length, the floor and the change, and returns the new locations and SP_Length. Data-access applies the result to the nodes.
  - Step 1, repair: SP_Length becomes at least the floor. The floor is the largest location, startLocation or endLocation of any element in the SegmentProfile document and of any element in its SegmentProfileReference, without the elements that leave. A missing or invalid SP_Length counts as the floor.
  - Step 2, the run: the smallest contiguous run of JourneyPoints around the change whose locations can be strictly increasing in 0.1 m steps between its anchors, the nearest JourneyPoints outside the run. Between two distinct neighbours the run is the one new JourneyPoint, and it gets the midpoint rounded to 0.1 m. Otherwise the run spreads evenly between the anchors. When the run does not fit, it grows by one JourneyPoint, below the change first, then above, and tries again. A run of several JourneyPoints may occupy an end of the Location range: one that reaches the start puts its first JourneyPoint at 0, one that reaches SP_Length puts its last JourneyPoint there. A single new JourneyPoint below the last one stays free of SP_Length, as the next bullet says.
  - Growing SP_Length is cheaper than moving one more JourneyPoint. Below the last JourneyPoint, while room of at least 0.2 m remains up to SP_Length, the new one gets the midpoint to SP_Length. Else the run's JourneyPoints get the mean distance g, 2 g, ... beyond the last unmoved one, and SP_Length becomes the last of those locations. g is the mean distance between consecutive JourneyPoints of that SegmentProfile, rounded to 0.1 m, or 500 m with fewer than two JourneyPoints or when the mean is below 0.1 m.
  - A removal in the middle changes no location. When the last JourneyPoint leaves, SP_Length becomes the new last location plus the previous end gap, floored by step 1. An emptied SegmentProfile keeps its SP_Length.

### Kilometre references

- The placement rule runs on every change of a JourneyPoint's location: a drop, a typed location, a move to another SegmentProfile, a Segment boundary drag, a shift by the Redistribution and an add. The JourneyPoint's reference points move to the new location. A JourneyPoint with exactly one Kilometre reference, or a new JourneyPoint, gets its `kmRef` from the anchors of the target SegmentProfile: the reference points of every JourneyPoint that did not move in this edit and every kilometre board. Between two anchors at distinct locations the value is linear in the location. Beyond the first or last anchor it is extrapolated from the nearest two. With one anchor it is that value plus the distance in kilometres. With no anchor an existing reference point keeps its value and a new JourneyPoint gets none. Where two anchors share a location, a line change, the last in document order counts for locations above it and the first for locations below. The result is rounded to 0.1 m, so at most four decimals. A JourneyPoint with two or more Kilometre references keeps their values on every move.
- The placement rule is one pure domain operation that takes the anchors and the new locations of all moved JourneyPoints and returns their values, so the Redistribution computes every moved JourneyPoint from the unmoved ones in one call.
- A typed Kilometre reference holds until the next placement replaces it, as a typed location does under story 45.
- `ascending` is never read or written. Every reference point the editor creates gets `virtualMarker="true"`, as TMS writes. A moved one keeps its attributes and children.
