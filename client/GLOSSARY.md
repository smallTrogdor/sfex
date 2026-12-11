# Sfera Explorer

The language of the web client, which edits one **Journey** at a time. Terms shared with lint, such as **Journey**, **SegmentProfile** and **Signal**, are in the [root glossary](../GLOSSARY.md).

## Language

**JourneyPoint**:
Something physical at a location in the **Journey**, for now a **Service Point** or a **Signal**.
_Avoid_: Element, row, item

**Service Point**:
A place where a train can stop or pass, defined in a **SegmentProfile** by one **TimingPoint** and the **TAF_TAP_Location** it refers to. It is a **Service Point** of the **Journey** only while the **JourneyProfile** constrains its **TimingPoint**. Every edit to a **Service Point** changes its **TimingPoint**, its **TAF_TAP_Location** and those constraints together. Several **Service Points** can share one **TAF_TAP_Location**, such as the two passes of a switchback station, and an edit to it changes all of them.
_Avoid_: Station, TimingPoint or TAF_TAP_Location when meaning the whole

**Unmodeled content**:
Content of a **Journey file** that is not part of a **JourneyPoint**, and that the client neither shows nor edits. It stays where it is when the user edits the **Journey**.
_Avoid_: Unmodeled element, unmodeled JourneyPoint, foreign content

**Signal name**:
The name domain experts know a **Signal** by, as shown on the sign at the signal. The files store it as the visual identifier of the **Signal**'s physical characteristics. It is not the physical signal id, which only identifies the **Signal** in the files.
_Avoid_: Physical ID, signal ID, visual identifier

**Journey view**:
The one list of **JourneyPoints** in journey order, one card each, where the user adds, edits, drags and removes them from the **Journey**.

**Segment view**:
A layer on top of the **Journey view** that shows where each **SegmentProfile** starts and ends. The user drags these boundaries and adds or removes **SegmentProfiles** there.
_Avoid_: Segment boxes

**SegmentProfile editor**:
A view of one **SegmentProfile** with all its **TimingPoints** and **Signals** in document order, also those that no **JourneyProfile** constrains and those of an **Unreferenced SegmentProfile**. The user edits there what the **Journey view** cannot show, such as a second **TimingPoint** with the same TP_ID.
_Avoid_: Segment view, which is the layer on the **Journey view**

**Segment boundary**:
Where one **SegmentProfile** ends and the next begins in the **Segment view**. Every **SegmentProfileReference** has one. The user drags it to move **JourneyPoints** between the two **SegmentProfiles**.
_Avoid_: Band, divider, segment header

**Review**:
The step where the user sees, per **Journey file**, how the XML differs from its **Baseline**, before exporting or editing further.

**Baseline**:
The content a **Journey file** had when it entered the **Journey**. A file the user creates has an empty Baseline.
_Avoid_: Original, imported version

**Skipped source file**:
A **Source file** that yields no **Journey file**.
_Avoid_: Skipped file, rejected file

**Import summary**:
The list with one row per **Journey file** of the **Journey**, each with the **Source file** it came from, and one row per file that import kept out: a **Skipped source file**, a **Skipped Journey file** or a **Journey file** that a later file of the same upload replaced. The rows cover every upload since the user last cleared the **Journey**. A row names the **Journey file** its file replaced and says what needs the user's attention.
_Avoid_: Upload list, file table
