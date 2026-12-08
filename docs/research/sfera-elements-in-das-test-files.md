# Research: SFERA elements in the DAS test files

Date: 2026-12-08. Question: issue #93. Schema: `SFERA_v3.00.xsd` at commit `a6d3b39` of this repo [X]. Data: `das_client/sfera/test_resources` of the DAS repo at commit `2822e8c1` [D].

This file collects facts for the decision on how edits treat content the client does not model. It makes no design decision. Each claim cites the schema as [X] with a line number, the client source as [C1] to [C3], or a measurement M1 to M4 that the section "Measurements" describes.

## Short answers

1. The 60 bare SegmentProfiles hold 13 element types inside `SP_Points`, `SP_Areas`, `SP_ContextInformation` and `SP_Characteristics`, 1 455 elements in all. KilometreReferencePoint is the most frequent with 557. TimingPoint and TAF_TAP_Location follow with 249 each, then Signal with 137 [M1].
2. Every one of those 13 types sits at a location in its SegmentProfile. Points carry `location`, areas carry `startLocation`, `endLocation` and a required `startEndQualifier`. Three types keep the location on a child element: Signal on `Signal_ID`, BaliseGroup on each `Balise`, and CurrentLimitation on each `CurrentLimitationChange` [M1] [X 2099-2103, 3315-3330].
3. Inside a SegmentProfile, only TimingPoint refers to another element. Its `TAF_TAP_LocationReference` names a TAF_TAP_Location by country code and primary location code. All 249 references resolve within the same Journey [M2] [X 2721-2740].
4. The JourneyProfile refers to three things. A SegmentProfileReference names a SegmentProfile by `SP_ID`, `SP_VersionMajor` and `SP_VersionMinor`. A TimingPointConstraints names a TimingPoint by `TP_ID`. A TrainCharacteristicsRef names a TrainCharacteristics by `TC_ID`, its versions and `TC_RU_ID`. All 60, 249 and 24 references resolve [M2] [X 2036-2055, 2756-2775, 2934-2952].
5. The JourneyProfile also holds located content that the client does not model: 31 TemporaryConstraints, 24 TrainCharacteristicsRef with a `location`, and 71 `JP_ContextInformation_NSPs` whose constraints carry start and end locations. These locations count from the start of the SegmentProfile that the enclosing SegmentProfileReference names [M1] [X 1164-1190, 2662-2690, 3417-3426, 5136-5140].
6. TrainCharacteristics refers to nothing. The 22 files hold only `TC_RU_ID` and a `TC_Features` element with attributes [M1].
7. The client models TimingPoint, TAF_TAP_Location, Signal and TimingPointConstraints, plus the SegmentProfileReference match and `SP_Length` [C1] [C2]. These make up 635 of the 1 455 located SegmentProfile elements, or 44 % [M1].
8. The test SegmentProfiles are small. The largest has 415 elements and 36 136 bytes. The median has 71 elements. A Journey has at most 6 SegmentProfiles [M3]. The test files do not exercise a large Journey.

## Layout of the test files

- The folder holds 197 XML files. By root element: 73 `G2B_EventPayload`, 60 `SegmentProfile`, 27 `JourneyProfile`, 22 `TrainCharacteristics`, 11 `SFERA_G2B_ReplyMessage`, 2 `SFERA_G2B_EventMessage` and 2 `SFERA_B2G_RequestMessage` [M1].
- The bare Journey files sit in 27 subfolders, one Journey per subfolder. No subfolder has more than one JourneyProfile or more than one TrainCharacteristics [M2].
- The messages sit at the top level of the folder. The replies embed 75 SegmentProfiles, 8 JourneyProfiles and 2 TrainCharacteristics. The section "Content only in messages" lists what they add.

## SegmentProfile elements

Counts are over the 60 bare SegmentProfiles [M1]. "Files" is the number of SegmentProfiles that hold the element. "Modeled" means the client reads it into a JourneyPoint [C1] [C2].

| Container | Element | Count | Files | Location | Refers to | Modeled |
| --- | --- | ---: | ---: | --- | --- | --- |
| SP_ContextInformation | KilometreReferencePoint | 557 | 60 | `location` | nothing | no |
| SP_Points | TimingPoint | 249 | 60 | `location` | TAF_TAP_Location by country and primary location code | yes |
| SP_Areas | TAF_TAP_Location | 249 | 60 | `startLocation`, `endLocation` | nothing | yes |
| SP_Points | Signal | 137 | 29 | `location` on `Signal_ID` | nothing | yes |
| SP_Points | NetworkSpecificPoint | 66 | 20 | `location` | nothing | no |
| SP_ContextInformation | CommunicationNetwork | 61 | 21 | `startLocation`, `endLocation` | nothing | no |
| SP_ContextInformation | ContactList | 55 | 25 | `startLocation`, `endLocation` on 54 of 55 | nothing | no |
| SP_ContextInformation | DecisiveGradientArea | 30 | 11 | `startLocation`, `endLocation` | nothing | no |
| SP_Areas | NetworkSpecificArea | 22 | 16 | `startLocation` on 15, `endLocation` on 13 | nothing | no |
| SP_ContextInformation | LevelCrossingArea | 12 | 1 | `startLocation`, `endLocation` | nothing | no |
| SP_Points | BaliseGroup | 8 | 1 | `location` on each `Balise` | nothing | no |
| SP_Characteristics | CurrentLimitation | 5 | 5 | `location` on each of 26 `CurrentLimitationChange` | nothing | no |
| SP_ContextInformation | ConnectionTrack | 4 | 4 | `location` | nothing | no |

Notes on the table:

- Every SegmentProfile also has `SP_Zone` with one `IM_ID`, and the root carries `SP_ID`, `SP_VersionMajor`, `SP_VersionMinor`, `SP_Length` and `SP_Status` [M1].
- The schema makes `startLocation` and `endLocation` optional on an area and `startEndQualifier` required. The qualifier takes `Starts`, `Ends`, `StartsEnds` or `WholeSP` [X 3315-3323, 5113-5126]. An area with a missing location is one that starts or ends outside the SegmentProfile.
- The XSD orders the children of `SP_Points` as TimingPoint, Signal, BaliseGroup, VirtualBalise, UnprotectedLevelCrossingStop and NetworkSpecificPoint [X 2307-2321]. `SP_Areas` and `SP_ContextInformation` have fixed orders too [X 2225-2250, 2270-2285]. The client keeps these orders when it adds a TimingPoint, TAF_TAP_Location, Signal or TimingPointConstraints [C3].
- `TP_ID`, the `Signal_ID` pair and the `identifier` attribute of a generic point are the element's own ids [X 2095-2103, 3324-3330, 4340-4344]. No other element in a SegmentProfile refers to a Signal or a NetworkSpecificPoint.
- 137 of the 249 TAF_TAP_Locations carry a `TAF_TAP_Location_NSP` [M1]. The client does not read it.

### Network-specific groups

NetworkSpecificPoint and NetworkSpecificArea carry an `NSP_GroupName`, which names the kind of network-specific content [M4]:

| Container | Group | Count |
| --- | --- | ---: |
| SP_Points/NetworkSpecificPoint | curvePoint | 37 |
| SP_Points/NetworkSpecificPoint | newLineSpeed | 13 |
| SP_Points/NetworkSpecificPoint | protectionSection | 13 |
| SP_Points/NetworkSpecificPoint | trackFootNotes | 2 |
| SP_Points/NetworkSpecificPoint | whistle | 1 |
| SP_Areas/NetworkSpecificArea | nonStandardTrackEquipment | 21 |
| SP_Areas/NetworkSpecificArea | tramArea | 1 |
| SP_Areas/TAF_TAP_Location/TAF_TAP_Location_NSP | newLineSpeed 48, stationSpeed 26, departureAuth 22, routeTableData 14, bracketStation 10, stationProperty 7, lineFootNotes 4, oPFootNotes 4, localRegulation_00001 2 | 137 |

## JourneyProfile elements

Counts are over the 27 bare JourneyProfiles [M1]. All children named below sit inside a `SegmentProfileReference`, except `TrainIdentification`.

| Element | Count | Files | Location | Refers to | Modeled |
| --- | ---: | ---: | --- | --- | --- |
| SegmentProfileReference | 60 | 27 | none | SegmentProfile by `SP_ID`, `SP_VersionMajor`, `SP_VersionMinor` | yes, as the match |
| TimingPointConstraints | 249 | 27 | none, it takes the TimingPoint's | TimingPoint by `TP_ID_Reference/@TP_ID` | yes |
| TemporaryConstraints | 31 | 7 | `startLocation` on 25, `endLocation` on 24 | nothing | no |
| JP_ContextInformation | 26 | 12 | 71 `JP_ContextInformation_NSPs`, whose constraints carry start and end locations | nothing | no |
| TrainCharacteristicsRef | 24 | 20 | `location` on all 24 | TrainCharacteristics by `TC_ID`, `TC_VersionMajor`, `TC_VersionMinor`, `TC_RU_ID` | no |
| TrainIdentification | 27 | 27 | none | nothing, it holds the `OTN_ID` | no |

- Each SegmentProfileReference also holds an `SP_Zone` and carries `SP_Direction` [M1].
- The 249 TimingPointConstraints carry `TP_StopSkipPass` and `TP_Information` on every element. 66 carry `TP_latestArrivalTime`, 69 hold `StoppingPointDepartureDetails` and 8 hold `StoppingPointInformation` [M1]. The client reads `TP_StopSkipPass` only [C2].
- The 31 TemporaryConstraints hold 19 AdditionalSpeedRestriction, 10 AdvisedSpeed and 2 NetworkSpecificConstraint, plus 21 TemporaryConstraintReason [M1].
- The 71 `JP_ContextInformation_NSPs` have the groups kilometreReferencePoint 36, VProSpeed 25, nonStandardIndication 5 and operationalIndication 4 [M4].
- The schema defines a TimingPoint reference as either a `TP_ID_Reference` or a stopping zone [X 2794-2803]. All 249 test constraints use `TP_ID_Reference`, and each names a TimingPoint in the SegmentProfile that its own SegmentProfileReference names [M2]. The client looks only in that SegmentProfile [C1].
- 20 of 27 JourneyProfiles hold a TrainCharacteristicsRef. The 24 references resolve to the TrainCharacteristics file in the same subfolder [M2].
- The schema allows a TemporarySignalConstraints and a ChangeReason in a SegmentProfileReference [X 2036-2055]. No test file uses them [M1].

## TrainCharacteristics elements

The 22 files hold the root with `TC_ID`, `TC_VersionMajor` and `TC_VersionMinor`, one `TC_RU_ID` and one `TC_Features` with no children. `TC_Features` carries `trainCategoryCode` and `brakedWeightPercentage` on all 22, and `trainLength` and `trainMaxSpeed` on 4 [M1] [M4]. The file refers to nothing. The client reads none of it [C1].

## What the client models

`sfera-xml-lookup.ts` matches a SegmentProfileReference to a SegmentProfile on `SP_ID` and both versions. It takes the TimingPoints and Signals among the children of `SP_Points`. It pairs each TimingPointConstraints with the TimingPoint whose `TP_ID` it names. It finds the TAF_TAP_Location in `SP_Areas` of any SegmentProfile of the Journey by country and primary location code [C1].

`journey-projection.ts` reads these attributes into JourneyPoints [C2]:

- TimingPoint: `TP_ID`, `location` and the `TAF_TAP_LocationReference` codes.
- TAF_TAP_Location: `teltsi_PrimaryLocationName` of its ident and `TAF_TAP_location_abbreviation`.
- Signal: `signal_ID_Physical` and `location` of `Signal_ID`, `visualIdentifier` of `SignalPhysicalCharacteristics`, and each `SignalFunction`.
- TimingPointConstraints: `TP_StopSkipPass`.

`journey-add.ts` names TemporaryConstraints, TrainCharacteristicsRef, JP_ContextInformation, NetworkSpecificPoint and other elements only to insert a new element at the position that the XSD sequence demands [C3]. It does not read them.

The unmodeled located content in SegmentProfiles is 820 elements, of which 557 are KilometreReferencePoints. In JourneyProfiles it is 31 TemporaryConstraints, 24 TrainCharacteristicsRef and 71 `JP_ContextInformation_NSPs` [M1].

## Size of SegmentProfiles

Element counts include every descendant and the root [M3].

| SegmentProfile | Elements | Located children | Bytes | Largest groups |
| --- | ---: | ---: | ---: | --- |
| `T20_SIM/SFERA_SP_T20_1.xml` | 415 | 107 | 36 136 | 32 KilometreReferencePoint, 14 DecisiveGradientArea, 11 Signal, 10 NetworkSpecificPoint, 10 CommunicationNetwork |
| `T3_protection_sections/SFERA_SP_T3_1.xml` | 338 | 99 | 27 119 | 49 KilometreReferencePoint, 21 TimingPoint, 21 TAF_TAP_Location |
| `T9_automatic_advancement/SFERA_SP_T9_1.xml` | 304 | 94 | 18 933 | 45 KilometreReferencePoint, 40 Signal |
| `T21_station_properties/SFERA_SP_T21_1.xml` | 200 | 44 | 20 550 | 8 each of TimingPoint, TAF_TAP_Location, ContactList, CommunicationNetwork, KilometreReferencePoint |
| `T8_graduated_station_speeds/SFERA_SP_T8_1.xml` | 190 | 37 | 19 387 | 14 KilometreReferencePoint, 8 TimingPoint, 8 TAF_TAP_Location |
| `T6_TAF_TAP_locations/SFERA_SP_T6_2.xml` | 170 | 43 | 14 508 | 14 each of TimingPoint, TAF_TAP_Location, KilometreReferencePoint |
| `T11_ASR_in_etcs_l2_section/SFERA_SP_T11_1.xml` | 168 | 50 | 14 293 | 23 KilometreReferencePoint, 12 TimingPoint |
| `T27_additional_servicepoints/SFERA_SP_T27_1.xml` | 164 | 39 | 13 222 | 14 KilometreReferencePoint, 9 TimingPoint |
| `T2_ASR_additional_speed_restrictions/SFERA_SP_T2_3.xml` | 143 | 39 | 11 552 | 16 KilometreReferencePoint, 9 TimingPoint |
| `T7_Balise_Whistle_TramArea/SFERA_SP_T7_1.xml` | 140 | 61 | 10 597 | 29 KilometreReferencePoint, 12 LevelCrossingArea, 8 BaliseGroup |

- "Located children" counts the children of the four containers plus the `IM_ID` in `SP_Zone`.
- The 60 SegmentProfiles hold 5 655 elements in all. The median SegmentProfile has 71 elements and 19 located children [M3].
- The Journeys with the most SegmentProfiles are T24 and T29 with 6, then T1 and T9999 with 5 [M3].
- The largest `SP_Length` values are 90 000 m in T3_1 and T11_1 [M1]. A long SegmentProfile in the test data does not mean many elements.

## Content only in messages

The 75 SegmentProfiles embedded in reply messages hold types that no bare file holds: 190 VirtualBalise in `SP_Points`, and 74 StaticSpeedProfile, 74 Curves, 74 RatedVoltage and 51 GradientAverage in `SP_Characteristics`. `SP_ContextInformation` holds 74 LineAndTrackIdentifier [M1]. The v3.00 sequence of `SP_Characteristics` has Gradient and GradientSteepest and no GradientAverage [X 2251-2269], so these messages follow another SFERA version. The 73 `G2B_EventPayload` files hold 63 NetworkSpecificEvent and 10 RelatedTrainInformation [M1].

## Measurements

The scripts parsed each file with Python `xml.etree.ElementTree`, run with `python3 -I`, and compared local names without namespace. They live outside the repo, in the session scratch directory.

- M1: element and attribute counts per root type, per container and per child type, over all 197 files. Bare files and profiles embedded in messages are counted apart.
- M2: reference resolution per subfolder. A SegmentProfileReference resolves when a SegmentProfile in the same subfolder has the same `SP_ID` and both versions. A TimingPointConstraints resolves when the matched SegmentProfile has a TimingPoint with that `TP_ID`. A TrainCharacteristicsRef resolves on `TC_ID` and both versions. A TAF_TAP_LocationReference resolves when a TAF_TAP_Location of any SegmentProfile in the subfolder has the same country and primary location code.
- M3: per bare SegmentProfile, the number of elements in the tree, the number of container children, and the file size in bytes.
- M4: the text of every `NSP_GroupName` and the attributes of `TC_Features`, grouped by enclosing element.

## Sources

- [X] `SFERA_v3.00.xsd` at the repo root, commit `a6d3b39`. Line numbers are cited in place.
- [D] DAS repo, `das_client/sfera/test_resources`, commit `2822e8c1` of 2025-10-28.
- [C1] `client/src/app/workspace/data-access/sfera-xml-lookup.ts`, commit `a6d3b39`, lines 25-60 and 103-128.
- [C2] `client/src/app/workspace/data-access/journey-projection.ts`, commit `a6d3b39`, lines 48-91.
- [C3] `client/src/app/workspace/data-access/journey-add.ts`, commit `a6d3b39`, lines 42-64.
