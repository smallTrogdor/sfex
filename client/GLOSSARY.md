# Sfera Explorer

The language of the web client, which edits one **Journey file set** at a time. Terms shared with lint, such as **Journey file set**, **SegmentProfile** and **Signal**, are in the [root glossary](../GLOSSARY.md).

## Language

**JourneyPoint**:
Something at a location in a **SegmentProfile** that the **Journey** passes, such as a **ServicePoint** or a **Signal**.
_Avoid_: Journey point, element, item, and **Row**, which is what the **JourneyView** shows for it

**ServicePoint**:
A place where a train can stop or pass: one **TimingPoint**, the **TAF_TAP_Location** it refers to, and its **KilometreReference**, all in one **SegmentProfile**. It is a ServicePoint of the **Journey** while a **TimingPointConstraint** of the **JourneyProfile** constrains its **TimingPoint**.
_Avoid_: Service point, station, and TimingPoint or TAF_TAP_Location when meaning the whole

**UnmodeledContent**:
Content of a **JourneyFile** that is not part of a **JourneyPoint**, and that the client neither shows nor edits. It stays where it is when the user edits the **Journey file set**.
_Avoid_: Unmodeled element, unmodeled JourneyPoint, foreign content

**SignalName**:
The name domain experts know a **Signal** by, as shown on the sign at the signal. The files store it as the visual identifier of the **Signal**'s physical characteristics. It is not the physical signal id, which only identifies the **Signal** in the files.
_Avoid_: Physical ID, signal ID, visual identifier

**JourneyOrder**:
The order of the **JourneyPoints** of the **Journey**: by the position of their **SegmentProfileReference** in the **JourneyProfile**, then by location, then by document order in the **SegmentProfile**. The **JourneyView** lists them in this order, and every edit keeps the order the user sees.
_Avoid_: Sort order, list order, row order

**KilometreReference**:
The position of a **JourneyPoint** on its line as a kilometre, relative to the origin of that line. It has no part in the **JourneyOrder**.
_Avoid_: Kilometre, km, chainage, and location, which is the distance from the start of the **SegmentProfile**

**LocationRange**:
The locations from 0 to the SP_Length of a **SegmentProfile**, both included. Every located element of the **SegmentProfile**, such as a **TimingPoint**, a **Signal** or a **TAF_TAP_Location**, lies within it.
_Avoid_: Border, edge, limit, and **SegmentProfileBoundary**, which is the place between two **SegmentProfileReferences**

**Redistribution**:
The change to the SP_Length of a **SegmentProfile** and to the locations of the fewest of its **JourneyPoints** that a change in its **JourneyPoints** needs, so that they keep their **JourneyOrder** at distinct locations within the **LocationRange**.
_Avoid_: Restructuring, respacing, re-layout

**JourneyView**:
The one list of **JourneyPoints** in **JourneyOrder**, one **Row** each, where the user adds, edits, drags and removes them from the **Journey**.

**Row**:
The line of one **JourneyPoint** in the **JourneyView**. The user selects it to edit the **JourneyPoint** and drags it to move the **JourneyPoint**.
_Avoid_: Card, entry, line

**JourneyPearlChain**:
The line that runs through every **Row** of the **JourneyView**, with a filled circle at a **ServicePoint** where the train stops, a hollow circle where it skips a stop and no circle where it passes.
_Avoid_: Route line, route column, PearlChain without "Journey"

**RangeView**:
A layer on top of the **JourneyView** that shows the **RangeLines** of one kind: the **SegmentView** or the **TrainCharacteristics view**. The user can show both at once.

**RangeLine**:
A line in the margin of the **JourneyView**, beside the **Rows** that one range covers. In the **SegmentView** the range is one **SegmentProfile**, and the break between two **RangeLines** is the **SegmentProfileBoundary**.
_Avoid_: Side line, segment line, and **LocationRange**, which is about the locations in a file

**SegmentView**:
The **RangeView** that shows where each **SegmentProfile** starts and ends, with one **RangeLine** per **SegmentProfile**. The user drags these boundaries and adds or removes **SegmentProfiles** there.
_Avoid_: Segment boxes

**SegmentProfileEditor**:
A view of one **SegmentProfile** with all its **TimingPoints** and **Signals** in document order, also those that no **JourneyProfile** constrains and those of an **Unreferenced SegmentProfile**. The user edits there what the **JourneyView** cannot show, such as a second **TimingPoint** with the same TP_ID.
_Avoid_: **SegmentView**, which is the layer on the **JourneyView**

**TrainCharacteristics view**:
The **RangeView** that shows which **TrainCharacteristics** applies to which **Rows**. A **RangeLine** starts at the **SegmentProfileBoundary** of the **SegmentProfileReference** whose **TrainCharacteristicsRef** names a **TrainCharacteristics** other than the one before. It runs to the next **TrainCharacteristicsBoundary** or to the end of the **Journey**. **Rows** before the first **TrainCharacteristicsRef** have a **RangeLine** that marks that no **TrainCharacteristics** applies, and a **TrainCharacteristicsRef** to a **TrainCharacteristics** that the **Journey file set** lacks has a **RangeLine** that marks it as missing. The user selects a **RangeLine** to edit its **TrainCharacteristics**, and the edit changes every **RangeLine** that names it.
_Avoid_: TC overlay, TC tab, Train Characteristics tab

**TrainCharacteristicsBoundary**:
Where the range of one **TrainCharacteristics** ends and the next begins in the **TrainCharacteristics view**. It is always a **SegmentProfileBoundary**.
_Avoid_: TC change, TC location

**SegmentProfileBoundary**:
Where one **SegmentProfile** ends and the next begins in the **SegmentView**. Every **SegmentProfileReference** has one. The user drags it to move **JourneyPoints** between the two **SegmentProfiles**.
_Avoid_: Segment boundary, band, divider, segment header

**FileExplorer**:
The view that lists the **JourneyFiles** of the **Journey file set** and is where the user uploads, creates and clears them.
_Avoid_: Import step, upload view, file list

**Review**:
The view where the user sees, per **JourneyFile**, how the XML differs from its **Baseline**, before exporting or editing further.

**Baseline**:
The content a **JourneyFile** had when it entered the **Journey file set**. A file the user creates has an empty Baseline.
_Avoid_: Original, imported version

**UploadPreview**:
The list of what each file of an upload would do to the **Journey file set**, shown before the upload enters it. A file enters as a new **JourneyFile**, replaces a **JourneyFile**, replaces a **JourneyFile** the user edited, or is skipped. The user removes files from the upload, then confirms or cancels it.
_Avoid_: Import summary, upload list, file table
