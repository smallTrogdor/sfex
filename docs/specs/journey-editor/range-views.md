# Journey editor: Range views

Part of the [Journey editor spec](./overview.md). A Range view is a layer on the Journey view that shows the Range lines of one kind. The Segment view is the first one, the [Train Characteristics view](./train-characteristics-view.md) the second.

## User Stories

### Segment view

52. As a test-team member, I want to switch on the Segment view on top of the Journey view, so that I see where each SegmentProfile starts and ends.
53. As a test-team member, I want to drag a SegmentProfile boundary, so that JourneyPoints near the boundary change SegmentProfile.
54. As a test-team member, I want to insert an empty SegmentProfile, so that I can split the journey further.
55. As a test-team member, I want to remove a SegmentProfile I inserted, so that I can simplify the journey. Removing an uploaded SegmentProfile is #64.

<!-- The story numbers jump here. -->

86. As a test-team member, I want a visible break between the Range lines of two SegmentProfiles, so that I see the Segment boundary although the Rows touch.

## Implementation Decisions

### Range views

- A Range view is a layer on the Journey view. It adds a margin column on the left of the list of Rows and draws one Range line there for every range of its kind, beside the Rows the range covers.
- A Range line stops 6 px short of the top of its first Row and of the bottom of its last Row. Two Range lines that follow each other therefore leave a break of 12 px, although the Rows touch.
- The Journey pearl chain is not a Range line. It has no break at any range.
- The Segment view and the [Train Characteristics view](./train-characteristics-view.md) are the Range views. Both can be on at once, each in its own margin column. Other kinds of ranges are out of scope.
- The Segment Range line is 1 px wide, changed from 2 px by the Train Characteristics view.

### Segment view

- A "Segments" toggle button on the left edge of the list of Rows switches the Segment view on. It is not part of the toolbar. It is off by default and stays as set until the page reloads. Switching it off only hides the layer and does not change the XML.
- With the Segment view on, the list of Rows has a margin column on the left. Every SegmentProfile with Rows has one brown Range line there, from its first Row to its last, in JourneyProfile order. The break between two Range lines is the Segment boundary. A SegmentProfile with Rows adds no line of its own to the list.
- A label runs top to bottom along the Range line. It shows `SP_Length` in bold, then `SP_Name`, then `SP_ID` in the lightest text. It stays at the top of the list while its Rows scroll. A label that does not fit ends with an ellipsis, and the tooltip holds the full text.
- An empty SegmentProfile has no Range line. It takes one small placeholder at its position with the note "no JourneyPoints". A SegmentProfileReference whose SegmentProfile was not uploaded takes one with the note "not uploaded". It cannot be dragged or removed, and no neighbouring Segment boundary can be dragged across it.
- The Range lines and the placeholders are not part of a Row drag. The ghost row counts for the Range line of the SegmentProfile it would land in.
- Every label and every placeholder is focusable and has the accessible name "Segment boundary" followed by the `SP_ID`.

#### Moving to another SegmentProfile

- A Row drag that lands in another SegmentProfile moves the JourneyPoint there, following stories 41, 42, 47 and 48. The Row drag and the Segment boundary drag share one move. The store command keeps its name, `moveJourneyPoint`, and takes the key and the index after the move.
- A Service Point that moves takes its TimingPoint, its `TimingPointConstraints`, its TAF_TAP_Location and its KilometreReferencePoints along. The constraints go to the SegmentProfileReference of the target SegmentProfile, in TimingPoint order. A Signal takes its `Signal` element and its KilometreReferencePoints along. The TAF_TAP_Location always moves; a second TimingPoint in the source that referred to the same code is a defect that lint reports.
- The move is refused, and nothing changes, when the target has the TP_ID, a TAF_TAP_Location or TimingPoint with the location code, or the physical signal id. The refusal names the reason, like the location-code refusals do, and the Journey view shows it as a message under the toolbar until the next drop.
- The source runs the removal Redistribution, the target the add Redistribution.
- A moved element keeps its own whitespace, and the source file keeps everything else. Only JourneyPoints move. Content the editor does not model stays in its original SegmentProfile.

#### Dragging a Segment boundary

- Dragging the Segment boundary between SegmentProfiles A and B past k Rows moves those k JourneyPoints between A and B. `SP_Length` of both stays.
- A Segment boundary moves only between its neighbouring Segment boundaries. The first Segment boundary cannot be dragged.
- Moved Rows keep their order and spread evenly over the free range, rounded to whole metres. Rows moving into B spread between 0 and the location of B's first remaining Row, or B's `SP_Length` when B has none. Rows moving into A spread between A's last remaining Row, or 0, and A's `SP_Length`.
- With the keyboard, the user focuses a Segment boundary and moves it one Row per Up or Down press as a preview. Enter applies the move and Escape cancels it. A drop or Enter changes the XML, a preview does not.
- A polite live region announces a move, for example "Moved 2 JourneyPoints to SP_SHORT".
- Segment boundaries cannot be dragged while a ghost row is being placed.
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
