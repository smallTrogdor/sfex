# SFERA

The SFERA vocabulary that more than one Sfera Explorer component uses. Terms that only one component uses live in that component's glossary.

## Language

**Journey**:
A train travel from a starting **JourneyPoint** to an ending **JourneyPoint** over sections of track. A **JourneyProfile** describes it and brings the **SegmentProfiles** and **TrainCharacteristics** it refers to into a chronological and geographical order.
_Avoid_: Test journey, trip, run, and Journey when meaning the files

**Journey file set**:
The **Journey files** that describe one **Journey**: at most one **JourneyProfile**, and any number of **SegmentProfiles**, **TrainCharacteristics** and **auxiliary files**. It can lack any of them while the user builds it up.
_Avoid_: Project, workspace, package, document set when meaning the SFERA content

**Complete Journey file set**:
A **Journey file set** with a **JourneyProfile** and no **unresolved reference**.
_Avoid_: Complete Journey, valid journey, finished journey

**Journey file**:
One SFERA file of a **Journey file set**, with a **JourneyProfile**, a **SegmentProfile**, a **TrainCharacteristics** or an **auxiliary file** as its root. It is never a message.
_Avoid_: Message, document when meaning the SFERA content

**Auxiliary file**:
A **Journey file** whose root is a RelatedTrainInformation or a ground-to-board event payload.
_Avoid_: Event file, extra file

**Source file**:
A file given to Sfera Explorer, which the client gets by upload. Import turns it into zero or more **Journey files**: a **bare Source file** becomes one, and a message becomes the **Journey files** it carries.
_Avoid_: Upload, input file

**Skipped file**:
What import keeps out of the **Journey file set**, with the reason: a **Source file** that yields no **Journey file**, or a file that a **Source file** yields whose status is Invalid or Unavailable.
_Avoid_: Skipped source file, skipped Journey file, skipped profile, rejected file, filtered file

**Bare Source file**:
A **Source file** that holds one **Journey file** and no SFERA message around it.
_Avoid_: Bare Journey file, bare profile, fragment, snippet

**Accepted root**:
A root element that **lint** and the client treat as a SFERA file: the root of a **bare Source file**, a ground-to-board reply message or a ground-to-board event message. Any other root is reported, even where the SFERA XSD allows it.
_Avoid_: Valid root, top-level element

**SFERA version**:
The version of the SFERA specification, written as a major and a minor number such as 4.00. Sfera Explorer follows one SFERA version. A message states its SFERA version and a **Journey file** does not. Two SFERA versions are compatible when their major numbers match.
_Avoid_: Schema version, XSD version, or plain "version", which means the version of a **JourneyProfile**, a **SegmentProfile** or a **TrainCharacteristics**

**JourneyProfile**:
The description of a **Journey** as an ordered sequence of **SegmentProfileReferences**, with additional information across the whole **Journey**. A **Journey file set** holds at most one JourneyProfile, and a new one replaces it, whatever its version.

**SegmentProfile**:
A definition of a section of railway track: its length and the **TimingPoints**, **Signals** and **TAF_TAP_Locations** at locations along it. Its id, major version and minor version identify it. A **JourneyProfile** places it in a **Journey** through a **SegmentProfileReference**. Segment is its short name.
_Avoid_: Section, and SegmentProfile when meaning its place in a **JourneyProfile**

**SegmentProfileReference**:
The place of a **SegmentProfile** in a **JourneyProfile**. A **JourneyProfile** refers to each **SegmentProfile** at most once, and each reference constrains each **TimingPoint** of its **SegmentProfile** at most once. A train that passes one place twice, such as at a switchback, passes it in two **SegmentProfiles**. Each reference can carry information for the **Journey** and **TrainCharacteristicsRefs**.

**Unresolved reference**:
A **SegmentProfileReference** that matches no **SegmentProfile**, or a **TrainCharacteristicsRef** that matches no **TrainCharacteristics**, in the **Journey file set**. A reference matches when both have the same id, the same major version and the same minor version. Versions compare as integers, so 01 and 1 are the same version. A missing minor version matches only another missing minor version.
_Avoid_: Unresolved SegmentProfileReference, dangling reference, broken reference, missing TrainCharacteristics

**Unreferenced SegmentProfile**:
A **SegmentProfile** in the **Journey file set** that no **SegmentProfileReference** of the **JourneyProfile** matches.
_Avoid_: Dangling SegmentProfile, orphan

**TrainCharacteristics**:
A definition of a train's properties, such as its length, weight and maximum speed. Its id, major version and minor version identify it. It applies to a **Journey** only through a **TrainCharacteristicsRef**.
_Avoid_: Train data, train properties when meaning the **Journey file**

**TrainCharacteristicsRef**:
A reference from a **SegmentProfileReference** to a **TrainCharacteristics**, which takes effect from a location or a stopping zone in its **SegmentProfile** until the next TrainCharacteristicsRef. A **SegmentProfileReference** can carry several, at different places. It can override some properties locally, such as the length, weight and maximum speed.
_Avoid_: TC change, TC switch

**TimingPoint**:
A point in a **SegmentProfile**, at a location within it, that a **JourneyProfile** can attach times and stop or pass instructions to. Its TP_ID identifies it within its **SegmentProfile**, so two TimingPoints of one **SegmentProfile** never share a TP_ID. TimingPoints in different **SegmentProfiles** can share one, as at a switchback. Each TimingPoint refers to one **TAF_TAP_Location** of its own **SegmentProfile**, and no other TimingPoint of that **SegmentProfile** refers to the same one.

**Arrival time**:
The latest time at which the train arrives at a **TimingPoint**, as the **JourneyProfile** states it for that **TimingPoint**. It is a date and a time of day in UTC.
_Avoid_: Operational arrival time, calculated arrival time, latest arrival time

**Planned arrival time**:
The **Arrival time** as first planned, which the **JourneyProfile** can state beside the **Arrival time**. It informs the driver and takes no part in calculations.
_Avoid_: Scheduled arrival time, timetable time

**Departure time**:
The time at which the train departs from a **TimingPoint**, as the **JourneyProfile** states it for that **TimingPoint**. It is a date and a time of day in UTC.
_Avoid_: Operational departure time, calculated departure time

**Planned departure time**:
The **Departure time** as first planned, which the **JourneyProfile** can state only beside a **Departure time**.
_Avoid_: Scheduled departure time, timetable time

**Stop type**:
The reason for a stop, which the **JourneyProfile** can state for a **TimingPoint** where the train stops. It names one activity, such as a commercial stop, and can say whether the stop is mandatory and whether it is planned. A **TimingPoint** that the train passes or skips has no Stop type.
_Avoid_: Stop reason, activity type, stop details

**TAF_TAP_Location**:
A named railway location in a **SegmentProfile**, identified by a country code and a primary location code. The code is unique within its **SegmentProfile**. A place that the **Journey** passes more than once has one TAF_TAP_Location in each **SegmentProfile** that passes it, and these are separate elements with the same code.
_Avoid_: Station, operating point, shared location

**Signal**:
A lineside signal in a **SegmentProfile**, at a location within it, identified by its physical signal id. Two Signals of one **SegmentProfile** never share a physical signal id. Signals in different **SegmentProfiles** can share one. Its **Kilometre reference** is in the reference point at its location, which moves with it.

**Kilometre reference**:
The position of a **JourneyPoint** on its line as a kilometre, relative to the origin of that line. The file states it in a KilometreReferencePoint at the location of the **JourneyPoint** in its **SegmentProfile**, which moves with the **JourneyPoint**. It has no part in the **Journey order**.
_Avoid_: Kilometre, km, chainage, and location, which is the distance from the start of the **SegmentProfile**

**Location range**:
The locations from 0 to the SP_Length of a **SegmentProfile**, both included. Every located element of the **SegmentProfile**, such as a **TimingPoint**, a **Signal** or a **TAF_TAP_Location**, lies within it.
_Avoid_: Border, edge, limit, and **Segment boundary**, which is the place between two **SegmentProfileReferences**
