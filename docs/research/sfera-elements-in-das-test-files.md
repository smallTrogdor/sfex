# Research: SFERA elements in the DAS test files

Date: 2026-12-08. Question: issue #93. Schema: `SFERA_v3.00.xsd` at commit `a6d3b39` of this repo [X]. Data: `sfera_mock/src/main/resources/static_sfera_resources` of the DAS repo at commit `de4be8efa` of 2026-12-03 [D].

This file collects facts for the decision on how edits treat content the client does not model. It makes no design decision. Each claim cites the schema as [X] with a line number, the mock's own schema as [X4], the mock source as [S1] to [S4], the client source as [C1] to [C3], or a measurement M1 to M5 that the section "Measurements" describes.

An earlier version of this file used `das_client/sfera/test_resources` of the DAS repo. The sfera_mock static resources are the accurate test files, so this version replaces it. The section "Changes from the earlier answer" lists what moved.

## Short answers

1. The 395 SegmentProfiles hold 13 element types inside `SP_Points`, `SP_Areas`, `SP_ContextInformation` and `SP_Characteristics`, 6 738 elements in all. KilometreReferencePoint is the most frequent with 2 415. Signal follows with 994, then TimingPoint and TAF_TAP_Location with 754 each, then DecisiveGradientArea with 552 [M1].
2. Every one of those 13 types sits at a location in its SegmentProfile. Points carry `location`, areas carry `startLocation`, `endLocation` and a required `startEndQualifier`. Three types keep the location on a child element: Signal on `Signal_ID`, BaliseGroup on each `Balise`, and CurrentLimitation on each `CurrentLimitationChange` [M1] [X 2095-2103, 3315-3330].
3. Inside a SegmentProfile, only TimingPoint refers to another element. Its `TAF_TAP_LocationReference` names a TAF_TAP_Location by country code and primary location code. All 754 references resolve, each to a TAF_TAP_Location in the same SegmentProfile [M2] [X 2721-2740].
4. The JourneyProfile refers to three things. A SegmentProfileReference names a SegmentProfile by `SP_ID`, `SP_VersionMajor` and `SP_VersionMinor`. A TimingPointConstraints names a TimingPoint by `TP_ID`. A TrainCharacteristicsRef names a TrainCharacteristics by `TC_ID`, its versions and `TC_RU_ID` [X 2036-2055, 2756-2775, 2934-2952]. In the 79 JourneyProfile files, 391 of 392 SegmentProfileReferences, 748 of 749 TimingPointConstraints and 74 of 78 TrainCharacteristicsRef resolve [M2]. The section "References that do not resolve" lists the rest.
5. The JourneyProfile also holds located content that the client does not model: 64 TemporaryConstraints, 77 TrainCharacteristicsRef with a `location`, and 369 `JP_ContextInformation_NSPs` whose constraints carry start and end locations. These locations count from the start of the SegmentProfile that the enclosing SegmentProfileReference names [M1] [X 1164-1190, 2662-2690, 3417-3426, 5136-5140].
6. TrainCharacteristics refers to nothing. The 74 files hold only `TC_RU_ID` and a `TC_Features` element with attributes [M1].
7. The client models TimingPoint, TAF_TAP_Location, Signal and TimingPointConstraints, plus the SegmentProfileReference match and `SP_Length` [C1] [C2]. These make up 2 502 of the 6 738 located SegmentProfile elements, or 37 % [M1].
8. The largest SegmentProfile has 598 elements and 55 295 bytes. The median has 55 elements and 5 369 bytes. The largest Journey, `1809_REN_BR`, has 48 SegmentProfiles with 2 327 elements and 232 311 bytes, plus a JourneyProfile of 596 elements and 54 351 bytes. 44 of 79 Journeys have one SegmentProfile [M3].
9. No element in the test files is missing from v3.00. Two attributes and one enumeration value are: `kmRefStart` and `kmRefEnd` on TemporaryConstraints, and `reasonCode="fixedTime"` on one AdvisedSpeed. All three are defined in SFERA v4.00, the version the mock declares [M5] [X4 5663-5672, 6147] [S4].

## Layout of the test files

- The folder holds 79 scenario subfolders and 1 389 XML files. Every file is a bare SFERA element, never a `SFERA_G2B_ReplyMessage` or other message wrapper [M1].
- The file name prefix names the root element: 839 `SFERA_Event_*` hold a `G2B_EventPayload`, 395 `SFERA_SP_*` a `SegmentProfile`, 79 `SFERA_JP_*` a `JourneyProfile`, 74 `SFERA_TC_*` a `TrainCharacteristics`, and 2 `SFERA_RTI_*` a `RelatedTrainInformation` [M1].
- A subfolder is one Journey, named by its operational train number and a description, such as `1513_OL_ZUE` or `T20_SIM`. Each subfolder has exactly one JourneyProfile. 72 have one TrainCharacteristics, 6 have none and `T37_tc_update` has two [M1].
- The mock loads the files by these names. It requires the folder prefix to equal the train number in the file name. It keys a SegmentProfile on the part of the file name after `SFERA_SP_`, which equals `SP_ID` in all 395 files, and ignores the version [S1] [S3] [M2]. File names such as `SFERA_SP_1513_6_Aarau.xml` and `SFERA_SP_T37_Updated.xml` follow this rule.
- The number at the end of an event file name is the delay in milliseconds after which the mock sends that payload [S2]. The 839 event files sit in 52 subfolders. They hold 716 RelatedTrainInformation, 103 NetworkSpecificEvent and 20 JourneyProfile updates, of which 16 have `JP_Status="Valid"`, 3 `Update` and 1 `Overwrite` [M1].
- The mock adds network-specific local regulations to the TAF_TAP_Locations of train T25 when it loads them, so the files of `T25_1513_with_local_regulations` hold less than the mock sends [S1].

## SegmentProfile elements

Counts are over the 395 SegmentProfiles [M1]. "Files" is the number of SegmentProfiles that hold the element. "Modeled" means the client reads it into a JourneyPoint [C1] [C2].

| Container | Element | Count | Files | Location | Refers to | Modeled |
| --- | --- | ---: | ---: | --- | --- | --- |
| SP_ContextInformation | KilometreReferencePoint | 2 415 | 395 | `location` | nothing | no |
| SP_Points | Signal | 994 | 305 | `location` on `Signal_ID` | nothing | yes |
| SP_Points | TimingPoint | 754 | 395 | `location` | TAF_TAP_Location by country and primary location code | yes |
| SP_Areas | TAF_TAP_Location | 754 | 395 | `startLocation`, `endLocation` | nothing | yes |
| SP_ContextInformation | DecisiveGradientArea | 552 | 238 | `startLocation`, `endLocation` | nothing | no |
| SP_ContextInformation | ContactList | 397 | 320 | `startLocation`, `endLocation` on 396, `WholeSP` on 1 | nothing | no |
| SP_Points | NetworkSpecificPoint | 352 | 126 | `location` | nothing | no |
| SP_ContextInformation | CommunicationNetwork | 300 | 199 | `startLocation`, `endLocation` | nothing | no |
| SP_Areas | NetworkSpecificArea | 68 | 58 | both on 17, start only on 11, end only on 9, `WholeSP` on 31 | nothing | no |
| SP_ContextInformation | LevelCrossingArea | 64 | 23 | `startLocation`, `endLocation` | nothing | no |
| SP_Points | BaliseGroup | 54 | 21 | `location` on each `Balise` | nothing | no |
| SP_Characteristics | CurrentLimitation | 23 | 23 | `location` on each of 72 `CurrentLimitationChange` | nothing | no |
| SP_ContextInformation | ConnectionTrack | 11 | 11 | `location` | nothing | no |

Notes on the table:

- Every SegmentProfile also has `SP_Zone` with one `IM_ID`, and the root carries `SP_ID`, `SP_VersionMajor`, `SP_VersionMinor`, `SP_Length` and `SP_Status` [M1]. Only 23 SegmentProfiles have `SP_Characteristics` [M1].
- The schema makes `startLocation` and `endLocation` optional on an area and `startEndQualifier` required. The qualifier takes `Starts`, `Ends`, `StartsEnds` or `WholeSP` [X 3315-3323, 5113-5126]. An area with a missing location starts or ends outside the SegmentProfile, or covers all of it [M4].
- The XSD orders the children of `SP_Points` as TimingPoint, Signal, BaliseGroup, VirtualBalise, UnprotectedLevelCrossingStop and NetworkSpecificPoint [X 2307-2321]. `SP_Areas` and `SP_ContextInformation` have fixed orders too [X 2225-2250, 2270-2285]. The client keeps these orders when it adds a TimingPoint, TAF_TAP_Location, Signal or TimingPointConstraints [C3].
- `TP_ID`, the `Signal_ID` pair and the `identifier` attribute of a generic point are the element's own ids [X 2095-2103, 3324-3330, 4340-4344]. No other element in a SegmentProfile refers to a Signal or a NetworkSpecificPoint. The `kmRef` of each KilometreReferencePoint is a kilometre value, not an id [M2].
- 458 of the 754 TAF_TAP_Locations carry 1 096 `TAF_TAP_Location_NSP` in all, and 23 Signals carry a `Signal_NSPs` [M4]. The client reads neither.

### Network-specific groups

NetworkSpecificPoint, NetworkSpecificArea and the NSP children carry an `NSP_GroupName`, which names the kind of network-specific content [M4]:

| Enclosing element | Groups |
| --- | --- |
| NetworkSpecificPoint | curvePoint 262, newLineSpeed 50, protectionSection 36, trackFootNotes 3, whistle 1 |
| NetworkSpecificArea | nonStandardTrackEquipment 67, tramArea 1 |
| TAF_TAP_Location_NSP | newLineSpeed 345, departureAuth 341, stationSpeed 198, lineFootNotes 89, stationProperty 37, oPFootNotes 32, routeTableData 29, bracketStation 22, stationProperty_00000 3 |
| Signal_NSPs | modification 13, sbbSpecific 7, routeTableData 3 |

## JourneyProfile elements

Counts are over the 79 JourneyProfile files [M1]. All children named below sit inside a `SegmentProfileReference`, except `TrainIdentification` and `General_JP_Information`.

| Element | Count | Files | Location | Refers to | Modeled |
| --- | ---: | ---: | --- | --- | --- |
| SegmentProfileReference | 392 | 79 | none | SegmentProfile by `SP_ID`, `SP_VersionMajor`, `SP_VersionMinor` | yes, as the match |
| TimingPointConstraints | 749 | 79 | none, it takes the TimingPoint's | TimingPoint by `TP_ID_Reference/@TP_ID` | yes |
| JP_ContextInformation | 300 | 32 | 369 `JP_ContextInformation_NSPs`, whose constraints carry start and end locations | nothing | no |
| TrainCharacteristicsRef | 78 | 73 | `location` on 77 | TrainCharacteristics by `TC_ID`, `TC_VersionMajor`, `TC_VersionMinor`, `TC_RU_ID` | no |
| TemporaryConstraints | 64 | 17 | `startLocation` on 53, `endLocation` on 52 | nothing | no |
| TrainIdentification | 79 | 79 | none | nothing, it holds the `OTN_ID` | no |
| General_JP_Information | 16 | 16 | none | nothing | no |

- Each SegmentProfileReference also holds an `SP_Zone` and carries `SP_Direction` [M1].
- The 749 TimingPointConstraints carry `TP_StopSkipPass` and `TP_Information` on every element. 435 carry `TP_latestArrivalTime`, 428 `TP_PlannedLatestArrivalTime`, 246 hold `StoppingPointDepartureDetails`, 12 `StoppingPointInformation` and 1 `TimingPointConstraints_NSPs` [M1]. The client reads `TP_StopSkipPass` only [C2].
- The 64 TemporaryConstraints hold 48 AdditionalSpeedRestriction, 14 AdvisedSpeed and 2 NetworkSpecificConstraint, plus 51 TemporaryConstraintReason [M1]. 42 carry `kmRefStart` and 44 `kmRefEnd`, which v3.00 does not define [M5].
- The 369 `JP_ContextInformation_NSPs` have the groups VProData 335, operationalIndication 28 and nonStandardIndication 6. `General_JP_Information` holds the groups TMSData 12, stop2PassOrPass2Stop 4, endDestinationChange 2, trainRunRerouting 2 and suspiciousSPs 1 [M4].
- The schema defines a TimingPoint reference as either a `TP_ID_Reference` or a stopping zone [X 2794-2803]. All 749 test constraints use `TP_ID_Reference`. Each one that resolves names a TimingPoint in the SegmentProfile that its own SegmentProfileReference names [M2]. The client looks only in that SegmentProfile [C1].
- The schema says a TrainCharacteristicsRef shall include a location or a stopping zone [X 2934-2937]. The one in `T55_request_related_train_information` has neither, and also has no `TC_VersionMinor` [M1].
- The schema allows a TemporarySignalConstraints and a ChangeReason in a SegmentProfileReference [X 2036-2055]. No test file uses them [M1].

### References that do not resolve

Resolution uses the full key that the schema names: `SP_ID` and both versions, `TP_ID` in the matched SegmentProfile, and `TC_ID`, both versions and `TC_RU_ID` [M2].

- `T34_missing_tc_for_g2b_error` refers to SegmentProfile `T34_2` and TrainCharacteristics `T34_1`, and the folder has neither. Its one TimingPointConstraints sits under the missing `T34_2`. The folder name says the gap is on purpose.
- In `MAN2_Abfahrtsdispomeldungen`, `T47_planned_time_deviation` and `T51_fixed_point_relevance`, the TrainCharacteristicsRef matches the TrainCharacteristics on `TC_ID` and both versions but not on `TC_RU_ID`: 1285 against 1185 in MAN2, 1185 against 1285 in T47 and T51. One event in T47 repeats the mismatch.
- One JourneyProfile update in `T42_invalid_sp` has a SegmentProfileReference with an empty `SP_ID` and versions `0`. The folder name says the gap is on purpose.
- The other 170 SegmentProfileReferences, 227 TimingPointConstraints and 17 TrainCharacteristicsRef in event JourneyProfiles resolve.

Every SegmentProfile file is the target of at least one SegmentProfileReference, in a JourneyProfile file or an event [M2].

## TrainCharacteristics elements

The 74 files hold the root with `TC_ID`, `TC_VersionMajor` and `TC_VersionMinor`, one `TC_RU_ID` and one `TC_Features` with no children. `TC_Features` carries `trainCategoryCode` and `brakedWeightPercentage` on all 74, and `trainLength` and `trainMaxSpeed` on 24 [M1]. The file refers to nothing. The client reads none of it [C1].

## What the client models

`sfera-xml-lookup.ts` matches a SegmentProfileReference to a SegmentProfile on `SP_ID` and both versions. It takes the TimingPoints and Signals among the children of `SP_Points`. It pairs each TimingPointConstraints with the TimingPoint whose `TP_ID` it names. It finds the TAF_TAP_Location in `SP_Areas` of any SegmentProfile of the Journey by country and primary location code [C1].

`journey-projection.ts` reads these attributes into JourneyPoints [C2]:

- TimingPoint: `TP_ID`, `location` and the `TAF_TAP_LocationReference` codes.
- TAF_TAP_Location: `teltsi_PrimaryLocationName` of its ident and `TAF_TAP_location_abbreviation`.
- Signal: `signal_ID_Physical` and `location` of `Signal_ID`, `visualIdentifier` of `SignalPhysicalCharacteristics`, and each `SignalFunction`.
- TimingPointConstraints: `TP_StopSkipPass`.

`journey-add.ts` names TemporaryConstraints, TrainCharacteristicsRef, JP_ContextInformation, NetworkSpecificPoint and other elements only to insert a new element at the position that the XSD sequence demands [C3]. It does not read them.

The unmodeled located content in SegmentProfiles is 4 236 elements, of which 2 415 are KilometreReferencePoints and 552 DecisiveGradientAreas. In JourneyProfiles it is 64 TemporaryConstraints, 77 located TrainCharacteristicsRef and 369 `JP_ContextInformation_NSPs` [M1].

## Size of SegmentProfiles and Journeys

Element counts include every descendant and the root. "Located children" counts the children of the four containers [M3].

| SegmentProfile | Elements | Located children | Bytes | Largest groups |
| --- | ---: | ---: | ---: | --- |
| `1671_UX_Teststrecke_alle_Signale/SFERA_SP_1671_1.xml` | 598 | 186 | 55 295 | 72 KilometreReferencePoint, 22 Signal, 22 DecisiveGradientArea |
| `1672_UX_Teststrecke_Block_Deckung_Signale/SFERA_SP_1672_1.xml` | 544 | 166 | 53 821 | 68 KilometreReferencePoint, 22 DecisiveGradientArea, 11 TimingPoint |
| `1670_UX_Teststrecke_keine_Signale/SFERA_SP_1670_1.xml` | 510 | 157 | 51 548 | 65 KilometreReferencePoint, 22 DecisiveGradientArea, 11 TimingPoint |
| `T20_SIM/SFERA_SP_T20_1.xml` | 415 | 106 | 37 317 | 32 KilometreReferencePoint, 14 DecisiveGradientArea, 11 Signal |
| `T28_elements_before_first_service_point/SFERA_SP_T28_1.xml` | 347 | 105 | 24 110 | 48 KilometreReferencePoint, 35 Signal, 10 TimingPoint |
| `T3_protection_sections/SFERA_SP_T3_1.xml` | 338 | 98 | 27 113 | 49 KilometreReferencePoint, 21 TimingPoint, 21 TAF_TAP_Location |
| `T36_short_term_changes/SFERA_SP_T36_1.xml` | 310 | 83 | 24 519 | 26 KilometreReferencePoint, 20 TimingPoint, 20 TAF_TAP_Location |
| `T9_automatic_advancement/SFERA_SP_T9_1.xml` | 304 | 93 | 18 927 | 45 KilometreReferencePoint, 40 Signal |
| `T35_journey_table_changes/SFERA_SP_T35_1_Normal_station.xml` | 303 | 57 | 39 036 | 26 KilometreReferencePoint, 15 NetworkSpecificPoint |
| `2266_AA_BS/SFERA_SP_2266_6_Olten.xml` | 253 | 64 | 29 272 | 25 KilometreReferencePoint, 17 Signal, 8 DecisiveGradientArea |

- The 395 SegmentProfiles hold 27 434 elements and 2 685 434 bytes in all. The median SegmentProfile has 55 elements, 13 located children and 5 369 bytes [M3].
- The largest `SP_Length` is 90 000 m, in five T scenarios such as T1_1 and T3_1 [M1]. A long SegmentProfile in the test data does not mean many elements.

The Journeys with the most SegmentProfiles are the real-route scenarios [M3]:

| Journey | SegmentProfiles | SP elements | SP bytes | JP elements | JP bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| `1809_REN_BR` | 48 | 2 327 | 232 311 | 596 | 54 351 |
| `2017_GD_SG` | 35 | 1 976 | 229 103 | 448 | 39 441 |
| `2029_GD_SG` | 35 | 1 970 | 229 026 | 448 | 39 440 |
| `15154_TH_FRI` | 25 | 1 353 | 139 799 | 353 | 32 883 |
| `15162_TH_FRI` | 25 | 1 365 | 140 450 | 353 | 32 853 |
| `1513_OL_ZUE` | 20 | 1 213 | 117 533 | 276 | 25 559 |
| `T25_1513_with_local_regulations` | 20 | 1 205 | 116 493 | 257 | 23 859 |

SegmentProfiles per Journey: 44 Journeys have 1, 20 have 2 to 5, 4 have 6, and 11 have 8 to 48 [M3].

## Elements not in SFERA v3.00

xmllint validated all 1 389 files against `SFERA_v3.00.xsd`. 1 368 pass and 21 fail, all on JourneyProfiles, bare or in an event [M5]:

- `kmRefStart` on 51 and `kmRefEnd` on 55 TemporaryConstraints in 16 subfolders. The v3.00 TemporaryConstraints has no such attribute [X 2662-2690, 3417-3426]. SFERA v4.00 defines both [X4 5663-5672].
- `reasonCode="fixedTime"` on one AdvisedSpeed in `T24_advised_speed/SFERA_JP_T24.xml`. The v3.00 enumeration lacks it [X 4803-4851]. v4.00 has it [X4 6147].

Every element name in the files exists in v3.00 [M5]. The files point to `../../SFERA.xsd`, and the mock's `SFERA.xsd` is SFERA v4.00 [X4 1-5, 83-84]. The mock's configuration sets `sfera-version: '4.00'` [S4]. So the test files are v4.00 data that rarely uses a v4-only feature.

## Changes from the earlier answer

- Data volume: 395 SegmentProfiles, 79 JourneyProfiles and 74 TrainCharacteristics, against 60, 27 and 22.
- Layout: the scenario folders hold bare files only. The earlier folder also had reply and request messages at the top level. Events are `G2B_EventPayload` files with a millisecond offset in the name.
- Element types: the same 13 SegmentProfile types. Signal moves from fourth to second place, and DecisiveGradientArea from eighth to fifth. The modeled share falls from 44 % to 37 %.
- References: the earlier data resolved fully. The new data has two scenarios with deliberate gaps and three TrainCharacteristicsRef whose `TC_RU_ID` differs from the TrainCharacteristics.
- Sizes: the largest Journey grows from 6 to 48 SegmentProfiles, and the largest SegmentProfile from 415 to 598 elements. The earlier answer said the test files do not exercise a large Journey. They now do.
- Version: the earlier v4 hints were VirtualBalise, GradientAverage and other elements in reply messages. None of these occur here. The new hints are `kmRefStart`, `kmRefEnd` and `fixedTime`.

## Measurements

The scripts parsed each file with Python `xml.etree.ElementTree`, run with `python3 -I`, and compared local names without namespace. They live outside the repo, in the session scratch directory.

- M1: element and attribute counts per root type, per container and per child type, over all 1 389 files. JourneyProfile files and JourneyProfiles inside events are counted apart. Counts in the tables are over the files, not the events.
- M2: reference resolution per subfolder, with the keys that the section "References that do not resolve" names. A TAF_TAP_LocationReference resolves when a TAF_TAP_Location of a SegmentProfile in the subfolder has the same country and primary location code. The check also compared each SegmentProfile's file name with its `SP_ID`, and listed every element or attribute in a SegmentProfile whose name contains `Ref`.
- M3: per SegmentProfile, the number of elements in the tree, the number of container children and the file size in bytes. Per Journey, the number of SegmentProfileReferences and the sums over the subfolder's SegmentProfiles.
- M4: the text of every `NSP_GroupName` grouped by enclosing element, the `startEndQualifier` of each area, and the NSP children of TAF_TAP_Location and Signal.
- M5: `xmllint --noout --schema SFERA_v3.00.xsd` on every file, plus a comparison of every element and attribute name in the files with the names that v3.00 and v4.00 declare.

## Sources

- [X] `SFERA_v3.00.xsd` at the repo root, commit `a6d3b39`. Line numbers are cited in place.
- [X4] DAS repo, `sfera_mock/src/main/resources/SFERA.xsd`, SFERA v4.00, commit `de4be8efa`.
- [D] DAS repo, `sfera_mock/src/main/resources/static_sfera_resources`, commit `de4be8efa` of 2026-12-03.
- [S1] DAS repo, `sfera_mock/src/main/java/ch/sbb/sferamock/messages/services/SegmentProfileRepository.java`, lines 27-28, 48-54 and 96-108.
- [S2] DAS repo, `sfera_mock/src/main/java/ch/sbb/sferamock/messages/services/EventRepository.java`, lines 23-25, 34-56 and 67.
- [S3] DAS repo, `sfera_mock/src/main/java/ch/sbb/sferamock/messages/services/JourneyProfileRepository.java`, lines 25-26 and 36-47.
- [S4] DAS repo, `sfera_mock/src/main/resources/application.yaml`, lines 70-78.
- [C1] `client/src/app/workspace/data-access/sfera-xml-lookup.ts`, commit `a6d3b39`, lines 25-60 and 103-128.
- [C2] `client/src/app/workspace/data-access/journey-projection.ts`, commit `a6d3b39`, lines 48-91.
- [C3] `client/src/app/workspace/data-access/journey-add.ts`, commit `a6d3b39`, lines 42-64.
