# Research: which SFERA messages carry which Journey files

Date: 2026-12-08. Ticket: #96. Schema: `SFERA_v3.00.xsd` at commit `4d5aff0`. DAS test files: `das_client/sfera/test_resources` of the DAS repo, as checked out on 2026-12-08.

This file collects facts for the decision on which source files import accepts. It makes no decision. A Journey file here is a static file whose root is a JourneyProfile, a SegmentProfile or a TrainCharacteristics, or an auxiliary file whose root is a RelatedTrainInformation or a `G2B_EventPayload`. A message is never a Journey file.

Citations of the form `[X:n]` point to line `n` of `SFERA_v3.00.xsd`. Citations of the form `[D:file]` point to a file under the DAS `test_resources` folder. `[C:file]` points to DAS client source under `das_client/sfera`. Line numbers in DAS files are not stable, so the DAS citations name the file only.

## Short answers

1. Only two of the six messages can carry Journey file content: `SFERA_G2B_ReplyMessage`, through `G2B_ReplyPayload`, and `SFERA_G2B_EventMessage`, through `G2B_EventPayload` [X:103] [X:114].
2. `G2B_ReplyPayload` can carry JourneyProfiles, SegmentProfiles, TrainCharacteristics and RelatedTrainInformation, each zero or more times, in that order, in one message [X:962].
3. `G2B_EventPayload` holds exactly one kind of child: JourneyProfiles, or one RelatedTrainInformation, or NetworkSpecificEvents, or a kind that is no Journey file at all [X:937]. It never carries a SegmentProfile or a TrainCharacteristics.
4. The four other messages carry none: `SFERA_B2G_EventMessage`, `SFERA_B2G_ReplyMessage`, `SFERA_B2G_RequestMessage` and `SFERA_G2B_RequestMessage` [X:67] [X:78] [X:89] [X:129]. A `SFERA_G2B_ReplyMessage` that holds a handshake acknowledgement or a handshake reject carries none either [X:114].
5. A reply marks a bad profile on the profile itself. A JourneyProfile has `JP_Status="Invalid"` or `JP_Status="Unavailable"` [X:4350]. A SegmentProfile has `SP_Status="Invalid"` [X:5050]. TrainCharacteristics has no status attribute [X:2901]. In the DAS files the marked profile still carries its full content.
6. The DAS bare event payload files hold either one RelatedTrainInformation (10 files) or one NetworkSpecificEvent (63 files). None holds a JourneyProfile.

## The six messages

Every message has a `MessageHeader` followed by a body [X:67] to [X:140]. The header carries routing data and is no Journey file [X:1445].

| Message | Body | Journey files it can carry | XPath |
| --- | --- | --- | --- |
| `SFERA_G2B_ReplyMessage` | one of `HandshakeAcknowledgement`, `HandshakeReject`, `G2B_ReplyPayload` [X:114] | JourneyProfile, SegmentProfile, TrainCharacteristics, RelatedTrainInformation, each 0 to many [X:962] | `/SFERA_G2B_ReplyMessage/G2B_ReplyPayload/JourneyProfile`, `.../SegmentProfile`, `.../TrainCharacteristics`, `.../RelatedTrainInformation` |
| `SFERA_G2B_EventMessage` | `G2B_EventPayload` [X:103] | the whole `G2B_EventPayload` as an event payload file. Inside it: JourneyProfiles (1 to many) or one RelatedTrainInformation [X:937] | `/SFERA_G2B_EventMessage/G2B_EventPayload`, `/SFERA_G2B_EventMessage/G2B_EventPayload/JourneyProfile`, `/SFERA_G2B_EventMessage/G2B_EventPayload/RelatedTrainInformation` |
| `SFERA_G2B_RequestMessage` | `G2B_Request` [X:129] | none. `G2B_Request` is a choice of driving mode, session termination, plain text, status report and NetworkSpecificEvent requests and `ForceDrivingModeChange` [X:981] | none |
| `SFERA_B2G_RequestMessage` | one of `HandshakeRequest`, `B2G_Request` [X:89] | none. `HandshakeRequest` holds train identification, supported operating modes and flags [X:1123]. `B2G_Request` holds requests such as `JP_Request`, `SP_Request` and `TC_Request`, which identify profiles but contain none [X:355] [X:1199] [X:2322] [X:2632] | none |
| `SFERA_B2G_EventMessage` | `B2G_EventPayload` [X:67] | none. The payload is a choice of status reports, driving mode reports, plain text, session termination and NetworkSpecificEvents [X:315] | none |
| `SFERA_B2G_ReplyMessage` | `B2G_ReplyPayload` [X:78] | none. Same kinds as the B2G event payload, plus `B2G_MessageResponse` [X:340] | none |

Three names in the B2G payloads look like Journey file content and are not:

- `B2G_StatusReport` can hold a `TrainCharacteristicsChange` [X:385]. It reports a change from the train and has no `TC_Features`, so it is no TrainCharacteristics [X:2920].
- `B2G_Request` can hold a `RelatedTrainInformationRequest` [X:355]. It asks for a RelatedTrainInformation and carries only an optional train identification [X:1908].
- `B2G_EventPayload` and `B2G_ReplyPayload` can carry NetworkSpecificEvents [X:325] [X:351]. The glossary definition of an auxiliary file covers only G2B event payloads, so these fall outside it.

## Several profiles in one message

`G2B_ReplyPayload` is a sequence, so one reply can carry several profiles of several kinds [X:962]. The order is fixed: all JourneyProfiles, then all SegmentProfiles, then all TrainCharacteristics, then the optional `G2B_MessageResponse`, then other content, then RelatedTrainInformation and NetworkSpecificEvents. A file with a SegmentProfile before a JourneyProfile does not match the schema.

The DAS replies use this:

- `SFERA_G2B_Reply_JP_request_9232.xml` carries 1 JourneyProfile with 23 SegmentProfileReferences and 23 SegmentProfiles [D:SFERA_G2B_Reply_JP_request_9232.xml].
- `SFERA_G2B_Reply_JP_request_9310.xml` carries 1 JourneyProfile with 28 SegmentProfileReferences and 28 SegmentProfiles [D:SFERA_G2B_Reply_JP_request_9310.xml].
- `SFERA_G2B_Reply_TC_request_T5.xml` carries 1 JourneyProfile and 1 TrainCharacteristics [D:SFERA_G2B_Reply_TC_request_T5.xml].
- `SFERA_G2B_Reply_JP_request_9315.xml`, `SFERA_G2B_Reply_SP_request_9315.xml` and `SFERA_G2B_Reply_TC_request_9315.xml` each carry one profile of one kind [D:SFERA_G2B_Reply_JP_request_9315.xml] [D:SFERA_G2B_Reply_SP_request_9315.xml] [D:SFERA_G2B_Reply_TC_request_9315.xml].

No DAS reply carries more than one JourneyProfile, a RelatedTrainInformation or a NetworkSpecificEvent. The schema allows each [X:962].

`G2B_EventPayload` is a choice [X:937]. One event message carries several JourneyProfiles, or several NetworkSpecificEvents, or exactly one RelatedTrainInformation. It cannot mix them. `SFERA_G2B_Event_JP_9315.xml` carries one JourneyProfile with `JP_Status="Valid"` and `JP_Version="3"` [D:SFERA_G2B_Event_JP_9315.xml]. `SFERA_G2B_EventMessage_9315.xml` carries one RelatedTrainInformation [D:SFERA_G2B_EventMessage_9315.xml].

## Invalid and unavailable profiles

The schema puts the status on the profile element.

- `JP_Status` on JourneyProfile takes `Valid`, `Invalid`, `Unavailable`, `Update` or `Overwrite` [X:4350]. The annotation cites SUBSET-126. In short, `Unavailable` says the requested part of the JourneyProfile does not exist yet, `Invalid` says the timing point in the request does not belong to the JourneyProfile sent before, and `Update` and `Overwrite` replace earlier JourneyProfiles. The attribute is optional and has no default [X:1155].
- `SP_Status` on SegmentProfile takes `Valid` or `Invalid` [X:5050]. Per the annotation, which cites SUBSET-125 section 10.1.3.23, `Invalid` says the ground system does not have the requested SegmentProfile. The attribute is optional [X:2017].
- TrainCharacteristics has no status attribute [X:2901].

A second error channel exists at message level. `G2B_ReplyPayload` can carry a `G2B_MessageResponse` with `result="OK"` or `result="ERROR"` and zero or more `G2B_Error` children [X:951] [X:4887]. A `G2B_Error` has an `errorCode`, an `XPath`, a `dataFirstAvailable` time and free text [X:925] [X:3188]. No DAS file uses `G2B_MessageResponse`.

The three DAS files show how the status is used:

- `SFERA_G2B_Reply_JP_request_9232_invalid_jp.xml` carries one JourneyProfile with `JP_Status="Invalid"` and nothing else. The JourneyProfile is otherwise identical to the one in `SFERA_G2B_Reply_JP_request_9232.xml`, with all 23 SegmentProfileReferences. The 23 SegmentProfiles of the valid reply are absent [D:SFERA_G2B_Reply_JP_request_9232_invalid_jp.xml].
- `SFERA_G2B_Reply_JP_request_9232_unavailable_jp.xml` differs from the invalid file only in `JP_Status="Unavailable"` [D:SFERA_G2B_Reply_JP_request_9232_unavailable_jp.xml].
- `SFERA_G2B_Reply_JP_request_9232_invalid_sp.xml` carries the JourneyProfile and all 23 SegmentProfiles. SegmentProfile `876-2` has `SP_Status="Invalid"` and still carries its full content. The file also differs from the valid reply in content unrelated to status: it lacks the `GradientAverage` elements and has two different curve radii in `876-2` [D:SFERA_G2B_Reply_JP_request_9232_invalid_sp.xml].

The DAS client treats a missing status as valid [C:lib/src/data/dto/journey_profile_dto.dart] [C:lib/src/data/dto/segment_profile_dto.dart]. It fails a JourneyProfile request when the first JourneyProfile is `Invalid` or `Unavailable` and saves nothing [C:lib/src/data/api/task/request_journey_profile_task.dart]. For the invalid SegmentProfile file its test expects the request to fail and 22 SegmentProfiles to be saved, so it drops only the invalid one [C:test/src/data/api/task/sfera_request_segment_profile_task_test.dart].

## What else is in an event payload

`G2B_EventPayload` has five possible kinds of child [X:937]. Under the glossary definition, the payload as a whole is an auxiliary event payload file whatever its child. Only two kinds of child are Journey file roots in their own right:

| Child | Journey file root in its own right? |
| --- | --- |
| `JourneyProfile`, 1 to many | yes, a JourneyProfile |
| `RelatedTrainInformation`, exactly 1 | yes, an auxiliary file |
| `NetworkSpecificEvent`, 1 to many | no. It holds a company code, an optional group name, name and value parameters and optional train identifications [X:1533] [X:3245] |
| `PlaintextMessage`, 1 to many | no |
| `C_DAS_C_Advice`, 1 to many | no |

The DAS repo keeps 73 bare event payload files, each with `G2B_EventPayload` as root and a single child [D:*/SFERA_Event_*.xml]:

- 10 hold one RelatedTrainInformation, 8 in `T9_automatic_advancement` and 2 in `T9999_mixed_journey`. Each gives the own train's position and delay [D:T9_automatic_advancement/SFERA_Event_T9_2000.xml].
- 63 hold one NetworkSpecificEvent. 60 use the parameter `message`, for example group `warnAppMsg` in `T17_warnapp`, and 3 use the parameter `koa` with group `uxTesting` in `T13_koa` [D:T17_warnapp/SFERA_Event_T17_1000.xml] [D:T13_koa/SFERA_Event_T13_3000.xml].

So in the DAS data an event payload file always wraps either a RelatedTrainInformation or a NetworkSpecificEvent. RelatedTrainInformation never appears as a bare root.

## DAS file inventory

The folder holds 197 XML files. By root element: 73 `G2B_EventPayload`, 60 `SegmentProfile`, 27 `JourneyProfile`, 22 `TrainCharacteristics`, 11 `SFERA_G2B_ReplyMessage`, 2 `SFERA_G2B_EventMessage` and 2 `SFERA_B2G_RequestMessage`. Measured with a Python script that reads each root element.

| DAS message file | Body | Journey file content |
| --- | --- | --- |
| `SFERA_B2G_RequestMessage_handshake.xml` | `HandshakeRequest` | none |
| `SFERA_B2G_Request_JP_request.xml` | `B2G_Request/JP_Request` | none |
| `SFERA_G2B_ReplyMessage_handshake.xml` | `HandshakeAcknowledgement` | none |
| `SFERA_G2B_ReplyMessage_handshake_rejected.xml` | `HandshakeReject` | none |
| `SFERA_G2B_Reply_JP_request_9232.xml` | `G2B_ReplyPayload` | 1 JourneyProfile, 23 SegmentProfiles |
| `SFERA_G2B_Reply_JP_request_9232_invalid_jp.xml` | `G2B_ReplyPayload` | 1 JourneyProfile, `JP_Status="Invalid"` |
| `SFERA_G2B_Reply_JP_request_9232_unavailable_jp.xml` | `G2B_ReplyPayload` | 1 JourneyProfile, `JP_Status="Unavailable"` |
| `SFERA_G2B_Reply_JP_request_9232_invalid_sp.xml` | `G2B_ReplyPayload` | 1 JourneyProfile, 23 SegmentProfiles, one with `SP_Status="Invalid"` |
| `SFERA_G2B_Reply_JP_request_9310.xml` | `G2B_ReplyPayload` | 1 JourneyProfile, 28 SegmentProfiles |
| `SFERA_G2B_Reply_JP_request_9315.xml` | `G2B_ReplyPayload` | 1 JourneyProfile |
| `SFERA_G2B_Reply_SP_request_9315.xml` | `G2B_ReplyPayload` | 1 SegmentProfile, `SP_Status="Valid"` |
| `SFERA_G2B_Reply_TC_request_9315.xml` | `G2B_ReplyPayload` | 1 TrainCharacteristics |
| `SFERA_G2B_Reply_TC_request_T5.xml` | `G2B_ReplyPayload` | 1 JourneyProfile, 1 TrainCharacteristics |
| `SFERA_G2B_Event_JP_9315.xml` | `G2B_EventPayload` | 1 JourneyProfile |
| `SFERA_G2B_EventMessage_9315.xml` | `G2B_EventPayload` | 1 RelatedTrainInformation |

## Sources

- `SFERA_v3.00.xsd` at the repo root, commit `4d5aff0`. Line numbers as cited.
- DAS repo, `das_client/sfera/test_resources`, read on 2026-12-08.
- DAS repo, `das_client/sfera/lib` and `das_client/sfera/test`, read on 2026-12-08, for how the DAS client treats the status attributes.
