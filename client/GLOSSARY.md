# Sfera Explorer

The language of the web client, which edits one **Journey** at a time. Terms shared with lint, such as **Journey**, **SegmentProfile** and **Signal**, are in the [root glossary](../GLOSSARY.md).

## Language

**JourneyPoint**:
Something physical at a location in the **Journey**, for now a **Service Point** or a **Signal**.
_Avoid_: Element, row, item

**Service Point**:
A place where a train can stop or pass, defined in a **SegmentProfile** by one **TimingPoint**, the one **TAF_TAP_Location** of that **SegmentProfile** it refers to, and the reference points of its **Kilometre reference**. It is a **Service Point** of the **Journey** only while the **JourneyProfile** constrains its **TimingPoint**. Every edit to a **Service Point** changes its **TimingPoint**, its **TAF_TAP_Location**, its reference points and those constraints together, and nothing in another **SegmentProfile**. The two passes of a switchback station are two **Service Points** with the same TP_ID and the same location code, one per **SegmentProfile**.
_Avoid_: Station, TimingPoint or TAF_TAP_Location when meaning the whole, shared TAF_TAP_Location

**Unmodeled content**:
Content of a **Journey file** that is not part of a **JourneyPoint**, and that the client neither shows nor edits. It stays where it is when the user edits the **Journey**.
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
The one list of **JourneyPoints** in **Journey order**, one card each, where the user adds, edits, drags and removes them from the **Journey**.

**Segment view**:
A layer on top of the **Journey view** that shows where each **SegmentProfile** starts and ends. The user drags these boundaries and adds or removes **SegmentProfiles** there.
_Avoid_: Segment boxes

**SegmentProfile editor**:
A view of one **SegmentProfile** with all its **TimingPoints** and **Signals** in document order, also those that no **JourneyProfile** constrains and those of an **Unreferenced SegmentProfile**. The user edits there what the **Journey view** cannot show, such as a second **TimingPoint** with the same TP_ID.
_Avoid_: Segment view, which is the layer on the **Journey view**

**Segment boundary**:
Where one **SegmentProfile** ends and the next begins in the **Segment view**. Every **SegmentProfileReference** has one. The user drags it to move **JourneyPoints** between the two **SegmentProfiles**.
_Avoid_: Band, divider, segment header

**File explorer**:
The view that lists the **Journey files** of the **Journey** and is where the user uploads, creates and clears them.
_Avoid_: Import step, upload view, file list

**Review**:
The view where the user sees, per **Journey file**, how the XML differs from its **Baseline**, before exporting or editing further.

**Baseline**:
The content a **Journey file** had when it entered the **Journey**. A file the user creates has an empty Baseline.
_Avoid_: Original, imported version

**Upload preview**:
The list of what each file of an upload would do to the **Journey**, shown before the upload enters it. A file enters as a new **Journey file**, replaces a **Journey file**, replaces a **Journey file** the user edited, or is skipped. The user removes files from the upload, then confirms or cancels it.
_Avoid_: Import summary, upload list, file table

**Skipped source file**:
A **Source file** that yields no **Journey file**. The **Upload preview** lists it with the reason, and it leaves no record once the user confirms the upload.
_Avoid_: Skipped file, rejected file
