# SFERA Explorer

The language of the web client, which edits one test journey at a time. SFERA terms shared with lint, such as **SegmentProfile** and **Signal**, are in the [root glossary](../GLOSSARY.md).

## Language

**Journey**:
The complete test journey being edited, consisting of one **JourneyProfile** and its **SegmentProfiles** and **TrainCharacteristics**. These definitions belong exclusively to this journey.

**JourneyPoint**:
Something physical at a location in the **Journey**, for now a **Service Point** or a **Signal**.
_Avoid_: Element, row, item

**Service Point**:
A place where a train can stop or pass, made of one **TimingPoint**, the **TAF_TAP_Location** it refers to, and the **JourneyProfile** constraints on that **TimingPoint**. A **TimingPoint** that the **JourneyProfile** does not constrain is not a **Service Point**. Every edit to a **Service Point** changes all of these together.
_Avoid_: Station, TimingPoint or TAF_TAP_Location when meaning the whole

**Signal name**:
The name domain experts know a **Signal** by, as shown on the sign at the signal. The files store it as the visual identifier of the **Signal**'s physical characteristics. It is not the physical signal id, which only identifies the **Signal** in the files.
_Avoid_: Physical ID, signal ID, visual identifier

**Journey view**:
The one list of **JourneyPoints** in journey order, one card each, where the user adds, edits, drags and deletes them.

**Segment view**:
A layer on top of the **Journey view** that shows where each **SegmentProfile** starts and ends. The user drags these boundaries and adds or removes **SegmentProfiles** there.
_Avoid_: Segment boxes

**Review**:
The step where the user sees, per file, how the XML differs from what was imported, before exporting or editing further.
