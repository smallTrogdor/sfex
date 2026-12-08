# Research: which SFERA messages carry which Journey files

Date: 2026-12-08. Ticket: #96. Schema: `SFERA_v3.00.xsd` at commit `4d5aff0`. Test files: `sfera_mock/src/main/resources/static_sfera_resources` of the DAS repo at commit `de4be8efa`, 1389 XML files in 79 scenario folders.

This file collects facts for the decision on which source files import accepts. It makes no decision. A Journey file here is a static file whose root is a JourneyProfile, a SegmentProfile or a TrainCharacteristics, or an auxiliary file whose root is a RelatedTrainInformation or a `G2B_EventPayload`. A message is never a Journey file.

This version replaces an earlier one that used `das_client/sfera/test_resources` (197 files). The sfera_mock static resources are the accurate test files. The last section lists what changed.

Citations:

- `[X:n]` is line `n` of `SFERA_v3.00.xsd` at the repo root.
- `[X4:n]` is line `n` of `sfera_mock/src/main/resources/SFERA.xsd`, the schema the mock compiles against.
- `[R:path]` is a file under `static_sfera_resources`.
- `[M:Class]` is a Java class under `sfera_mock/src/main/java/ch/sbb/sferamock/messages`.
- `[README]` is `sfera_mock/README.md`, section "Add new Scenario".

## Short answers

1. Only two of the six messages can carry Journey file content: `SFERA_G2B_ReplyMessage`, through `G2B_ReplyPayload`, and `SFERA_G2B_EventMessage`, through `G2B_EventPayload` [X:103] [X:114].
2. `G2B_ReplyPayload` can carry JourneyProfiles, SegmentProfiles, TrainCharacteristics and RelatedTrainInformation, each zero or more times, in that order, in one message [X:962].
3. `G2B_EventPayload` holds exactly one kind of child: JourneyProfiles, or one RelatedTrainInformation, or NetworkSpecificEvents, or a kind that is no Journey file at all [X:937]. It never carries a SegmentProfile or a TrainCharacteristics.
4. The four other messages carry none: `SFERA_B2G_EventMessage`, `SFERA_B2G_ReplyMessage`, `SFERA_B2G_RequestMessage` and `SFERA_G2B_RequestMessage` [X:67] [X:78] [X:89] [X:129]. A `SFERA_G2B_ReplyMessage` that holds a handshake acknowledgement or a handshake reject carries none either [X:114].
5. The test folder holds no message at all. Every one of the 1389 files is a bare Journey file: 839 `G2B_EventPayload`, 395 `SegmentProfile`, 79 `JourneyProfile`, 74 `TrainCharacteristics` and 2 `RelatedTrainInformation`. The mock wraps them into messages at runtime [M:sfera/SferaMessageCreator].
6. A reply marks a bad profile on the profile. The mock builds these markers itself, and no test file contains `Invalid` or `Unavailable`. A missing JourneyProfile becomes an empty JourneyProfile with `JP_Status="Unavailable"`. A missing SegmentProfile becomes a stub with only its identity and `SP_Status="Invalid"`. A missing TrainCharacteristics is dropped, and a reply with none left is a `G2B_MessageResponse` with `result="ERROR"` [M:services/SferaApplicationService].
7. The bare event payload files hold one child each: 716 a RelatedTrainInformation, 103 a NetworkSpecificEvent and 20 a JourneyProfile [R:*/SFERA_Event_*.xml].
8. The test files are written for SFERA 4.00, not 3.00. The mock's schema has `version="4.00"` [X4:84] and the mock sends `SFERA_Version` 4.00 (`application.yaml`, key `sfera.sfera-version`). 1371 files point to that schema with `xsi:noNamespaceSchemaLocation="../../SFERA.xsd"`.

## The six messages

Every message has a `MessageHeader` followed by a body [X:67] to [X:140]. The header carries routing data and is no Journey file [X:1445].

| Message | Body | Journey files it can carry | XPath |
| --- | --- | --- | --- |
| `SFERA_G2B_ReplyMessage` | one of `HandshakeAcknowledgement`, `HandshakeReject`, `G2B_ReplyPayload` [X:114] | JourneyProfile, SegmentProfile, TrainCharacteristics, RelatedTrainInformation, each 0 to many [X:962] | `/SFERA_G2B_ReplyMessage/G2B_ReplyPayload/JourneyProfile`, `.../SegmentProfile`, `.../TrainCharacteristics`, `.../RelatedTrainInformation` |
| `SFERA_G2B_EventMessage` | `G2B_EventPayload` [X:103] | the whole `G2B_EventPayload` as an event payload file. Inside it: JourneyProfiles (1 to many) or one RelatedTrainInformation [X:937] | `/SFERA_G2B_EventMessage/G2B_EventPayload`, `/SFERA_G2B_EventMessage/G2B_EventPayload/JourneyProfile`, `/SFERA_G2B_EventMessage/G2B_EventPayload/RelatedTrainInformation` |
| `SFERA_G2B_RequestMessage` | `G2B_Request` [X:129] | none. `G2B_Request` is a choice of driving mode, session termination, plain text, status report and NetworkSpecificEvent requests and `ForceDrivingModeChange` [X:981] | none |
| `SFERA_B2G_RequestMessage` | one of `HandshakeRequest`, `B2G_Request` [X:89] | none. `B2G_Request` holds requests such as `JP_Request`, `SP_Request` and `TC_Request`, which identify profiles but contain none [X:355] [X:1199] [X:2322] [X:2632] | none |
| `SFERA_B2G_EventMessage` | `B2G_EventPayload` [X:67] | none. The payload is a choice of status reports, driving mode reports, plain text, session termination and NetworkSpecificEvents [X:315] | none |
| `SFERA_B2G_ReplyMessage` | `B2G_ReplyPayload` [X:78] | none. Same kinds as the B2G event payload, plus `B2G_MessageResponse` [X:340] | none |

Three names in the B2G payloads look like Journey file content and are not:

- `B2G_StatusReport` can hold a `TrainCharacteristicsChange` [X:385]. It reports a change from the train and has no `TC_Features`, so it is no TrainCharacteristics [X:2920].
- `B2G_Request` can hold a `RelatedTrainInformationRequest` [X:355]. It asks for a RelatedTrainInformation and carries only an optional train identification [X:1908].
- `B2G_EventPayload` and `B2G_ReplyPayload` can carry NetworkSpecificEvents [X:325] [X:351]. The glossary definition of an auxiliary file covers only G2B event payloads, so these fall outside it.

### How 4.00 differs for these questions

The mock's 4.00 schema keeps the same structure for the two G2B messages that matter, with three differences:

- The handshake elements are `DAS_HandshakeAcknowledgement` and `DAS_HandshakeReject` [X4:154].
- `G2B_EventPayload` drops `PlaintextMessage` from its choice. The other four kinds stay [X4:1755].
- `G2B_ReplyPayload` drops `PlaintextMessage` and adds `ExistingActiveDevice` at the end. The order of JourneyProfile, SegmentProfile, TrainCharacteristics and RelatedTrainInformation is unchanged [X4:1822].

4.00 also adds message families for DI and FTC, such as `SFERA_G2B_FTC_ReplyMessage` [X4:172] to [X4:329]. No test file uses them.

Every element name in the test files exists in 3.00. Two attribute names do not: `kmRefStart` and `kmRefEnd` on `TemporaryConstraints` [X4:5668]. 21 files use them, all JourneyProfiles or event payloads that hold a JourneyProfile, for example [R:T2_ASR_additional_speed_restrictions/SFERA_JP_T2.xml]. This check compares names only. It does not validate the files against either schema.

## How a scenario folder is organised

The folder holds 79 scenario folders and no other files. A folder is named `<train number>_<comment>` [README]. The prefixes split three ways: 18 numeric train numbers such as `1513_OL_ZUE`, 3 `MAN` folders such as `MAN2_Abfahrtsdispomeldungen` and 58 `T` test folders such as `T42_invalid_sp`.

Each file name encodes its root and the train number. The mock reads files by name pattern and rejects a file whose train number differs from the folder's [M:services/JourneyProfileRepository] [M:services/EventRepository].

| File name | Root | Count | Per folder |
| --- | --- | --- | --- |
| `SFERA_JP_<train>.xml` | `JourneyProfile` | 79 | exactly 1 |
| `SFERA_SP_<train>_<sp id suffix>.xml` | `SegmentProfile` | 395 | 1 to 48 |
| `SFERA_TC_<train>_<tc id suffix>.xml` | `TrainCharacteristics` | 74 | 0 to 2 |
| `SFERA_RTI_<train>.xml` | `RelatedTrainInformation` | 2 | 0 or 1 |
| `SFERA_Event_<train>_<n>.xml` | `G2B_EventPayload` | 839 | 0 to 122 |

The root and the name prefix agree in all 1389 files. The SP and TC file names carry the profile ID: `SFERA_SP_1513_1_Olten.xml` holds SegmentProfile `1513_1_Olten` [M:services/SegmentProfileRepository] [M:services/TrainCharacteristicsRepository].

The number `<n>` in an event file name is a delay in milliseconds after the client registers. `SFERA_Event_1513_1000.xml` is sent 1 second after registration [README] [M:services/EventRepository]. Registration happens on a successful handshake whose operating mode sends JourneyProfile updates [M:services/RegistrationService]. The mock then schedules every event of the folder at its delay [M:services/EventService]. If the requested train number ends in `M`, the mock schedules nothing and sends the events one at a time, in delay order, on a manual trigger [M:model/TrainIdentification] [M:SessionsActuator].

27 folders have no event files. 6 folders have no TrainCharacteristics file: `T2`, `T3`, `T4`, `T6`, `T18` and `T34`. Only `T55_request_related_train_information` and `T9999_mixed_journey` have an RTI file. If no RTI file exists, the mock replies with an empty RelatedTrainInformation [README].

The files in a folder do not always match the references in the bare JourneyProfile:

- `T34_missing_tc_for_g2b_error` references SegmentProfile `T34_2` and TrainCharacteristics `T34_1`, and neither file exists. The folder name says the gap is deliberate.
- `8958_AA_OL` holds two SegmentProfiles, `T37_tc_update` holds one SegmentProfile and one TrainCharacteristics, and `T57_journey_updates` holds one SegmentProfile that the bare JourneyProfile does not reference. Event JourneyProfiles reference some of these, for example the one in `T37_tc_update`.

### What the mock changes when it wraps a file

A bare file is not byte for byte what the mock sends:

- It sets the train identification of a JourneyProfile, and of the own train in a RelatedTrainInformation, to the one in the request [M:sfera/SferaMessageCreator].
- It replaces placeholder times in JourneyProfiles. A time in year 9999 is an offset after registration and a time in year 0001 an offset before it [README] [M:common/XmlDateHelper]. 20 files use these placeholders.
- For train numbers listed in `localregulations.train-numbers`, currently only `T25`, it appends local regulation NSPs to the SegmentProfiles [M:services/SegmentProfileRepository].

## Several profiles in one message

`G2B_ReplyPayload` is a sequence, so one reply can carry several profiles of several kinds [X:962]. The order is fixed: all JourneyProfiles, then all SegmentProfiles, then all TrainCharacteristics, then the optional `G2B_MessageResponse`, then other content, then RelatedTrainInformation and NetworkSpecificEvents. A file with a SegmentProfile before a JourneyProfile does not match the schema.

The mock never mixes kinds in one reply. It builds one reply per request [M:sfera/SferaMessageCreator]:

| Request | Reply content | Source files |
| --- | --- | --- |
| `JP_Request` | exactly 1 JourneyProfile | `SFERA_JP_<train>.xml` |
| `SP_Request` | 1 SegmentProfile per requested ID | `SFERA_SP_*.xml` |
| `TC_Request` | 1 TrainCharacteristics per requested ID that exists | `SFERA_TC_*.xml` |
| `RelatedTrainInformationRequest` | 1 RelatedTrainInformation per requested train | `SFERA_RTI_<train>.xml` |

`G2B_EventPayload` is a choice [X:937]. One event message carries several JourneyProfiles, or several NetworkSpecificEvents, or exactly one RelatedTrainInformation. It cannot mix them. In the test files every event payload has exactly one child. The 20 with a JourneyProfile each hold one JourneyProfile.

## Invalid and unavailable profiles

The schema puts the status on the profile element.

- `JP_Status` on JourneyProfile takes `Valid`, `Invalid`, `Unavailable`, `Update` or `Overwrite` [X:4350]. The annotation cites SUBSET-126. In short, `Unavailable` says the requested part of the JourneyProfile does not exist yet, `Invalid` says the timing point in the request does not belong to the JourneyProfile sent before, and `Update` and `Overwrite` replace earlier JourneyProfiles. The attribute is optional and has no default [X:1155].
- `SP_Status` on SegmentProfile takes `Valid` or `Invalid` [X:5050]. Per the annotation, which cites SUBSET-125 section 10.1.3.23, `Invalid` says the ground system does not have the requested SegmentProfile. The attribute is optional [X:2017].
- TrainCharacteristics has no status attribute [X:2901].

A second error channel exists at message level. `G2B_ReplyPayload` can carry a `G2B_MessageResponse` with `result="OK"` or `result="ERROR"` and zero or more `G2B_Error` children [X:951] [X:4887]. A `G2B_Error` has an `errorCode`, an `XPath`, a `dataFirstAvailable` time and free text [X:925] [X:3188].

No test file has `JP_Status` or `SP_Status` set to `Invalid` or `Unavailable`. All 79 bare JourneyProfiles have `JP_Status="Valid"`. The mock produces the bad cases at runtime [M:services/SferaApplicationService]:

- No `SFERA_JP_<train>.xml` for the requested train: the reply carries a JourneyProfile with only `JP_Status="Unavailable"`, plus the train identification. It has no SegmentProfileReferences.
- A requested SegmentProfile ID with no file: the reply carries, in its place, a SegmentProfile with `SP_ID`, `SP_VersionMajor`, `SP_VersionMinor`, `SP_Zone/IM_ID` and `SP_Status="Invalid"` and no content. The other requested SegmentProfiles come with their content in the same reply. `T42_invalid_sp` tests this: its event JourneyProfile references a SegmentProfile with an empty `SP_ID` [R:T42_invalid_sp/SFERA_Event_T42_4000.xml].
- A requested TrainCharacteristics ID with no file: the mock leaves it out. If none of the requested ones exists, the reply is a `G2B_MessageResponse` with `result="ERROR"` and one `G2B_Error` with `errorCode="50"`, which the mock names "could not process data" [M:common/SferaErrorCodes]. `T34_missing_tc_for_g2b_error` tests this.

`JP_Status` values `Update` and `Overwrite` do appear in the test files, on event JourneyProfiles: `Update` in [R:T36_short_term_changes/SFERA_Event_T36_32900.xml], [R:T57_journey_updates/SFERA_Event_T57_4000.xml] and [R:T58_available_brake_series/SFERA_Event_T58_3000.xml], and `Overwrite` in [R:T57_journey_updates/SFERA_Event_T57_8000.xml]. The other 16 event JourneyProfiles have `JP_Status="Valid"`.

## What else is in an event payload

`G2B_EventPayload` has five possible kinds of child in 3.00 [X:937]. Under the glossary definition, the payload as a whole is an auxiliary event payload file whatever its child. Only two kinds of child are Journey file roots in their own right:

| Child | Journey file root in its own right? | Bare files |
| --- | --- | --- |
| `JourneyProfile`, 1 to many | yes, a JourneyProfile | 20 |
| `RelatedTrainInformation`, exactly 1 | yes, an auxiliary file | 716 |
| `NetworkSpecificEvent`, 1 to many | no. It holds a company code, an optional group name, name and value parameters and optional train identifications [X:1533] [X:3245] | 103 |
| `PlaintextMessage`, 1 to many | no. Removed in 4.00 [X4:1755] | 0 |
| `C_DAS_C_Advice`, 1 to many | no | 0 |

The mock wraps each event payload in a `SFERA_G2B_EventMessage` and treats the three kinds differently. For a RelatedTrainInformation it sets the own train's identification. For JourneyProfiles it replaces placeholder times and sets the train identification. It sends a NetworkSpecificEvent unchanged [M:services/EventService] [M:sfera/SferaMessageCreator].

The 716 RelatedTrainInformation events come from 43 folders, most from the numeric train folders: 122 in `1809_REN_BR`, 69 in `2029_GD_SG`, 66 in `15154_TH_FRI` and 65 in `1513_OL_ZUE`. Each gives the own train's position as a SegmentProfile ID and location, and in 713 of the 716 files a delay [R:1513_OL_ZUE/SFERA_Event_1513_1000.xml]. A sequence of them moves the train along the journey over time.

The 103 NetworkSpecificEvents each hold one parameter. By group name: 60 `warnAppMsg`, 16 `ddMsg`, 14 `lmlcMsg` and 13 `uxTesting`. By parameter name: 76 `message`, 14 `disturbanceMsg` and 13 `koa` [R:T17_warnapp/SFERA_Event_T17_1000.xml].

## What changed from the earlier answer

The schema facts stand. The data facts changed:

- The earlier folder held 15 messages. The sfera_mock folder holds none. Every file is a bare Journey file, and messages exist only at runtime.
- The earlier answer said no bare event payload held a JourneyProfile and that RelatedTrainInformation never appeared as a bare root. Here 20 event payloads hold a JourneyProfile, some with `JP_Status="Update"` or `"Overwrite"`, and 2 files have RelatedTrainInformation as root.
- The earlier invalid and unavailable files kept the full profile content. The mock sends an unavailable JourneyProfile with no content and an invalid SegmentProfile as a stub with no content.
- The earlier answer said no test file used `G2B_MessageResponse`. The mock sends one with `G2B_Error` code 50 when no requested TrainCharacteristics exists.
- The earlier folder had replies that combined a JourneyProfile with SegmentProfiles or with a TrainCharacteristics. The mock never combines kinds in one reply. The schema still allows it.
- Event payloads are mostly RelatedTrainInformation here (716 of 839), where the earlier folder had mostly NetworkSpecificEvents (63 of 73).
- The test files target SFERA 4.00, and 21 of them use attributes that 3.00 does not declare.

## Sources

- `SFERA_v3.00.xsd` at the repo root, commit `4d5aff0`. Line numbers as cited.
- DAS repo at commit `de4be8efa`: `sfera_mock/src/main/resources/static_sfera_resources`, `sfera_mock/src/main/resources/SFERA.xsd`, `sfera_mock/src/main/resources/application.yaml`, `sfera_mock/README.md` and the Java classes under `sfera_mock/src/main/java/ch/sbb/sferamock/messages`.
- Counts come from two Python scripts that parse every file, read the root element and children, and collect status attributes, profile IDs and element names. They are not in the repo.
