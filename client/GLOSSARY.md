# Sfera Explorer

The language of the web client, which edits one **Journey file set** at a time. Terms shared with lint, such as **Journey file set**, **SegmentProfile** and **Signal**, are in the [root glossary](../GLOSSARY.md).

## Language

**JourneyPoint**:
Something physical at a location in the **Journey**, for now a **Service Point** or a **Signal**.
_Avoid_: Element, item, and **Row**, which is what the **Journey view** shows for it

**Service Point**:
A place where a train can stop or pass, defined in a **SegmentProfile** by one **TimingPoint**, the one **TAF_TAP_Location** of that **SegmentProfile** it refers to, and the reference points of its **Kilometre reference**. It is a **Service Point** of the **Journey** only while the **JourneyProfile** constrains its **TimingPoint**. Every edit to a **Service Point** changes its **TimingPoint**, its **TAF_TAP_Location**, its reference points and those constraints together, and nothing in another **SegmentProfile**. The two passes of a switchback station are two **Service Points** with the same TP_ID and the same location code, one per **SegmentProfile**.
_Avoid_: Station, TimingPoint or TAF_TAP_Location when meaning the whole, shared TAF_TAP_Location

**Unmodeled content**:
Content of a **Journey file** that is not part of a **JourneyPoint**, and that the client neither shows nor edits. It stays where it is when the user edits the **Journey file set**.
_Avoid_: Unmodeled element, unmodeled JourneyPoint, foreign content

**Signal name**:
The name domain experts know a **Signal** by, as shown on the sign at the signal. The files store it as the visual identifier of the **Signal**'s physical characteristics. It is not the physical signal id, which only identifies the **Signal** in the files.
_Avoid_: Physical ID, signal ID, visual identifier

**Journey order**:
The order of the **JourneyPoints** of the **Journey**: by the position of their **SegmentProfileReference** in the **JourneyProfile**, then by location, then by document order in the **SegmentProfile**. The **Journey view** lists them in this order, and every edit keeps the order the user sees.
_Avoid_: Sort order, list order, row order

**Redistribution**:
The change to the SP_Length of a **SegmentProfile** and to the locations of the fewest of its **JourneyPoints** that a change in its **JourneyPoints** needs, so that they keep their **Journey order** at distinct locations within the **Location range**.
_Avoid_: Restructuring, respacing, re-layout

**Journey view**:
The one list of **JourneyPoints** in **Journey order**, one **Row** each, where the user adds, edits, drags and removes them from the **Journey**.

**Row**:
The line of one **JourneyPoint** in the **Journey view**. The user selects it to edit the **JourneyPoint** and drags it to move the **JourneyPoint**.
_Avoid_: Card, entry, line

**Journey pearl chain**:
The line that runs through every **Row** of the **Journey view**, with a filled circle at a **Service Point** where the train stops, a hollow circle where it skips a stop and no circle where it passes.
_Avoid_: Route line, route column, pearl chain without "Journey"

**Range view**:
A layer on top of the **Journey view** that shows the **Range lines** of one kind: the **Segment view** or the **Train Characteristics view**. The user can show both at once.

**Range line**:
A line in the margin of the **Journey view**, beside the **Rows** that one range covers. In the **Segment view** the range is one **SegmentProfile**, and the break between two **Range lines** is the **Segment boundary**.
_Avoid_: Side line, segment line, and **Location range**, which is about the locations in a file

**Segment view**:
The **Range view** that shows where each **SegmentProfile** starts and ends, with one **Range line** per **SegmentProfile**. The user drags these boundaries and adds or removes **SegmentProfiles** there.
_Avoid_: Segment boxes

**SegmentProfile editor**:
A view of one **SegmentProfile** with all its **TimingPoints** and **Signals** in document order, also those that no **JourneyProfile** constrains and those of an **Unreferenced SegmentProfile**. The user edits there what the **Journey view** cannot show, such as a second **TimingPoint** with the same TP_ID.
_Avoid_: Segment view, which is the layer on the **Journey view**

**Train Characteristics view**:
The **Range view** that shows which **TrainCharacteristics** applies to which **Rows**. A **Range line** starts at the **Segment boundary** of the **SegmentProfileReference** whose **TrainCharacteristicsRef** names a **TrainCharacteristics** other than the one before. It runs to the next **TrainCharacteristics boundary** or to the end of the **Journey**. **Rows** before the first **TrainCharacteristicsRef** have a **Range line** that marks that no **TrainCharacteristics** applies, and a **TrainCharacteristicsRef** to a **TrainCharacteristics** that the **Journey file set** lacks has a **Range line** that marks it as missing. The user selects a **Range line** to edit its **TrainCharacteristics**, and the edit changes every **Range line** that names it.
_Avoid_: TC overlay, TC tab, Train Characteristics tab

**TrainCharacteristics boundary**:
Where the range of one **TrainCharacteristics** ends and the next begins in the **Train Characteristics view**. It is always a **Segment boundary**.
_Avoid_: TC change, TC location

**Segment boundary**:
Where one **SegmentProfile** ends and the next begins in the **Segment view**. Every **SegmentProfileReference** has one. The user drags it to move **JourneyPoints** between the two **SegmentProfiles**.
_Avoid_: Band, divider, segment header

**File explorer**:
The view that lists the **Journey files** of the **Journey file set** and is where the user uploads, creates and clears them.
_Avoid_: Import step, upload view, file list

**Review**:
The view where the user sees, per **Journey file**, how the XML differs from its **Baseline**, before exporting or editing further.

**Baseline**:
The content a **Journey file** had when it entered the **Journey file set**. A file the user creates has an empty Baseline.
_Avoid_: Original, imported version

**Upload preview**:
The list of what each file of an upload would do to the **Journey file set**, shown before the upload enters it. A file enters as a new **Journey file**, replaces a **Journey file**, replaces a **Journey file** the user edited, or is skipped. The user removes files from the upload, then confirms or cancels it.
_Avoid_: Import summary, upload list, file table

**Source file**:
A file that the user uploads. Import turns it into zero or more **Journey files**: a **bare Journey file** becomes one, and a message becomes the **Journey files** it carries.
_Avoid_: Upload, input file

**Skipped file**:
Something an upload carries that does not enter the **Journey file set**: a **Source file** that yields no **Journey file**, or a file that a **Source file** yields whose status is Invalid or Unavailable. The **Upload preview** lists it with the reason, and it leaves no record once the user confirms the upload.
_Avoid_: Skipped source file, skipped Journey file, skipped profile, rejected file, filtered file
