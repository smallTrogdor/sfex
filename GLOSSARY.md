# SFERA Explorer

The language used to describe a single test journey and its profiles. SFERA Explorer works on one journey at a time; profile definitions are not shared between journeys.

## Language

**Journey**:
The complete test journey being edited, consisting of one **JourneyProfile** and its **SegmentProfiles** and **TrainCharacteristics**. These definitions belong exclusively to this journey.

**JourneyProfile**:
A description of a train journey whose route is an ordered sequence of **SegmentProfileReferences**.

**SegmentProfile**:
A definition of a section of railway track belonging to the journey being worked on, distinct from that journey's reference to the section.

**SegmentProfileReference**:
An occurrence of a **SegmentProfile** in a **JourneyProfile**. The same segment may occur more than once, and each occurrence can carry journey-specific information and **TrainCharacteristicsRefs**.
_Avoid_: SegmentProfile when referring to a journey occurrence

**TrainCharacteristics**:
A definition of a train's properties belonging to a **Journey**, separate from the places in that journey where those properties apply.

**TrainCharacteristicsRef**:
A reference to **TrainCharacteristics** associated with a **SegmentProfileReference**, indicating a change in the train properties applicable to the journey.
