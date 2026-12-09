# SFERA Explorer

The language of the web client, which edits one **Journey** at a time. Terms shared with lint, such as **Journey**, **SegmentProfile** and **Signal**, are in the [root glossary](../GLOSSARY.md).

## Language

**JourneyPoint**:
Something physical at a location in the **Journey**, for now a **Service Point** or a **Signal**.
_Avoid_: Element, row, item

**Service Point**:
A place where a train can stop or pass, defined in a **SegmentProfile** by one **TimingPoint** and the **TAF_TAP_Location** it refers to. It is a **Service Point** of the **Journey** only while the **JourneyProfile** constrains its **TimingPoint**. Every edit to a **Service Point** changes its **TimingPoint**, its **TAF_TAP_Location** and those constraints together.
_Avoid_: Station, TimingPoint or TAF_TAP_Location when meaning the whole

**Unmodeled content**:
Content of a **Journey file** that is not part of a **JourneyPoint**, and that the client neither shows nor edits. It stays where it is when the user edits the **Journey**.
_Avoid_: Unmodeled element, unmodeled JourneyPoint, foreign content

**Signal name**:
The name domain experts know a **Signal** by, as shown on the sign at the signal. The files store it as the visual identifier of the **Signal**'s physical characteristics. It is not the physical signal id, which only identifies the **Signal** in the files.
_Avoid_: Physical ID, signal ID, visual identifier

**Journey view**:
The one list of **JourneyPoints** in journey order, one card each, where the user adds, edits, drags and deletes them.

**Segment view**:
A layer on top of the **Journey view** that shows where each **SegmentProfile** starts and ends. The user drags these boundaries and adds or removes **SegmentProfiles** there.
_Avoid_: Segment boxes

**Segment boundary**:
Where one **SegmentProfile** ends and the next begins in the **Segment view**. Every **SegmentProfileReference** has one. The user drags it to move **JourneyPoints** between the two **SegmentProfiles**.
_Avoid_: Band, divider, segment header

**Review**:
The step where the user sees, per file, how the XML differs from what was imported, before exporting or editing further.

**Skipped file**:
An uploaded file that the editor cannot read as a **JourneyProfile**, **SegmentProfile** or **TrainCharacteristics**, because it is not well-formed XML or has another root.

**Unused file**:
An uploaded file that the editor reads but the **Journey** does not use: a second **JourneyProfile**, a second **TrainCharacteristics**, or a **SegmentProfile** that the **JourneyProfile** does not reference.

**Source file**:
A file the user uploads. Import turns it into zero or more **Journey files**: a bare profile or **auxiliary file** becomes one, and a message becomes the **Journey files** it carries.
_Avoid_: Upload, input file
