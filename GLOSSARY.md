# SFERA

The SFERA vocabulary that more than one Sfera Explorer component uses. Terms that only one component uses live in that component's glossary.

## Language

**Journey**:
The complete package of SFERA files for one train journey: its **JourneyProfiles**, **SegmentProfiles** and **TrainCharacteristics**. A Journey can be incomplete. It can lack a **JourneyProfile** or some **SegmentProfiles** while the user builds it up.
_Avoid_: Test journey, document set when meaning the SFERA content

**JourneyProfile**:
A description of a train journey whose route is an ordered sequence of **SegmentProfileReferences**.

**SegmentProfile**:
A definition of a section of railway track, distinct from a journey's reference to the section.

**SegmentProfileReference**:
The place of a **SegmentProfile** in a **JourneyProfile**. A **JourneyProfile** refers to each **SegmentProfile** at most once, and each reference can carry journey-specific information and **TrainCharacteristicsRefs**.
_Avoid_: SegmentProfile when referring to a journey occurrence

**Unresolved SegmentProfileReference**:
A **SegmentProfileReference** that matches no **SegmentProfile** in the **Journey**. A reference matches a **SegmentProfile** when both have the same id and the same versions.
_Avoid_: Dangling reference, broken reference

**Unreferenced SegmentProfile**:
A **SegmentProfile** in the **Journey** that no **SegmentProfileReference** in any **JourneyProfile** of the **Journey** matches.
_Avoid_: Dangling SegmentProfile, orphan

**TrainCharacteristics**:
A definition of a train's properties, separate from the places in a journey where those properties apply.

**TrainCharacteristicsRef**:
A reference to **TrainCharacteristics** associated with a **SegmentProfileReference**, indicating a change in the train properties applicable to the journey.

**TimingPoint**:
A point in a **SegmentProfile**, at a location within it, that a **JourneyProfile** can attach times and stop or pass instructions to.

**TAF_TAP_Location**:
A named railway location in a **SegmentProfile**, identified by a country code and a primary location code.
_Avoid_: Station, operating point

**Signal**:
A lineside signal in a **SegmentProfile**, at a location within it, identified by its physical signal id.
