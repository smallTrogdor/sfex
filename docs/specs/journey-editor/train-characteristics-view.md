# Journey editor: TrainCharacteristics view

Part of the [Journey editor spec](./overview.md). The TrainCharacteristics view is the second RangeView on the JourneyView. It shows which TrainCharacteristics applies to which Rows, and its sidebar edits the values of a TrainCharacteristics.

## Problem Statement

A Journey has a TrainCharacteristics: the train category, length, maximum speed, braked weight percentage and more, which das_client shows the driver and uses for braking curves. The JourneyProfile says where each TrainCharacteristics applies, through a TrainCharacteristicsRef on a SegmentProfileReference. Sfera Explorer reads none of this. #142 records `TC_Features` and its four attributes as unmodeled.

A user sees nowhere which TrainCharacteristics a Journey uses or whether it applies at all. They cannot tell when the JourneyProfile refers to a TrainCharacteristics the Journey file set lacks. To change a train length or a braked weight percentage, they have to edit the XML by hand. The "Add Journey files" form creates a TrainCharacteristics with an empty `TC_Features`, and nothing in the client can fill it in.

## Solution

A second RangeView, the TrainCharacteristics view, sits next to the SegmentView on the left edge of the JourneyView. A "Train Characteristics" flap switches it on. Its RangeLines are autumn, an orange-brown close to the brown of the SegmentView, and both RangeViews can show at once.

A RangeLine starts at the RangeBoundary of the SegmentProfileReference whose TrainCharacteristicsRef names a TrainCharacteristics. It runs to the next RangeBoundary or to the end of the Journey. A RangeLine takes one of three states:

- **Filled.** The TrainCharacteristics is in the Journey file set.
- **Hollow.** The JourneyProfile refers to a TrainCharacteristics that the Journey file set has no file for.
- **Dashed and hollow.** The Rows before the first TrainCharacteristicsRef, where no TrainCharacteristics applies.

When the JourneyProfile has no TrainCharacteristicsRef at all, the flap itself is dashed and hollow.

Clicking a RangeLine opens the sidebar:

- **Filled line.** The sidebar shows the `TC_ID` and the version, read-only, and the values in two tabs. **Train** has the sections Basics, Brakes, Traction and Resistance. **General** has `TC_RU_ID` and ETCS.
- **Hollow line.** The user uploads the missing file or creates it with the ref's `TC_ID` and version.
- **Dashed line or hollow flap.** The user uploads or creates a TrainCharacteristics, and the client adds the TrainCharacteristicsRef that makes it apply.

The terms TrainCharacteristics view and RangeBoundary are in the client glossary.

## User Stories

### Switching the view on

87. As a test-team member, I want a "Train Characteristics" flap on the left edge of the JourneyView, below the "Segments" flap, so that I switch the TrainCharacteristics view on where I switch the SegmentView on.
88. As a test-team member, I want the TrainCharacteristics view and the SegmentView on at the same time, so that I see both kinds of range beside the same Rows.
89. As a test-team member, I want the two views told apart by colour, brown for SegmentProfiles and autumn for TrainCharacteristics, so that I know which line belongs to which view.
90. As a test-team member, I want the TrainCharacteristics column right next to the Segment column, on its outer side, so that the two kinds of range read as one margin and the Segment lines I drag stay closest to the Rows.
91. As a test-team member, I want the TrainCharacteristics view off when the page loads, so that the JourneyView starts as it does today.
92. As a test-team member, I want switching the view off to change nothing in the XML, so that the flap only shows and hides the layer.

### RangeLines

93. As a test-team member, I want one RangeLine from the SegmentProfileReference that refers to a TrainCharacteristics to the end of the Journey, so that I see which Rows it applies to.
94. As a test-team member, I want a TrainCharacteristicsRef that names the same TrainCharacteristics and version as the one before to start no new RangeLine, so that a JourneyProfile that repeats its ref on every SegmentProfileReference shows one line.
95. As a test-team member, I want a ref to a different TrainCharacteristics to end the RangeLine before it, so that I see where the train changes.
96. As a test-team member, I want every RangeBoundary of the TrainCharacteristics view to sit on a RangeBoundary of the SegmentView, so that the two views line up.
97. As a test-team member, I want the `TC_ID` beside its RangeLine in regular weight, so that I can read which TrainCharacteristics applies without opening the sidebar.
98. As a test-team member, I want the label to stay at the top of the list while its Rows scroll, as the SegmentView labels do, so that a long range keeps its name in sight.
99. As a test-team member, I want the RangeLines thin, so that they do not compete with the JourneyPearlChain.
100.  As a test-team member, I want a filled line for a TrainCharacteristics that the Journey file set has, so that I see at a glance that the file is there.
101.  As a test-team member, I want a hollow line for a TrainCharacteristics the JourneyProfile refers to but the Journey file set lacks, so that I notice the missing file.
102.  As a test-team member, I want a dashed hollow line beside the Rows that no TrainCharacteristics covers, so that I see where the Journey has none.
103.  As a test-team member, I want no text label on a dashed line, and only the `TC_ID` on a hollow line, so that the margin stays quiet and the sidebar explains the state.
104.  As a test-team member, I want a RangeLine to grow wider and the pointer to change to a hand when I point at it, so that I know I can click it.
105.  As a test-team member, I want the wider line never to touch its label, so that the label stays readable while I point at the line.
106.  As a test-team member, I want the line whose sidebar is open to stay wide, so that I see which range I am editing.
107.  As a keyboard user, I want to focus a RangeLine and open its sidebar with Enter, so that I reach the TrainCharacteristics without a mouse.
108.  As a screen-reader user, I want a RangeLine to be announced as "Train Characteristics" followed by its `TC_ID`, or by "none" on a dashed line, so that I know what it stands for.

### The flap without TrainCharacteristics

109. As a test-team member, I want the flap dashed and hollow while the JourneyProfile has no TrainCharacteristicsRef, so that I see before switching it on that the Journey has no TrainCharacteristics.
110. As a test-team member, I want a click on the hollow flap to switch the view on and open the sidebar for the whole Journey, so that I can add a TrainCharacteristics right away.
111. As a test-team member, I want the flap to fill once a TrainCharacteristicsRef exists, so that it shows the new state without a reload.

### Sidebar of a filled line

112. As a test-team member, I want the sidebar titled "Train Characteristics", so that I know what I edit.
113. As a test-team member, I want the `TC_ID` and the version at the top of the sidebar, read-only and without a warning, so that I see which file I edit and nothing invites me to change its identity.
114. As a test-team member, I want a small note on how many segments refer to this TrainCharacteristics, so that I know an edit reaches every one of them.
115. As a test-team member, I want the values in two tabs, Train and General, so that each tab stays short.
     - 115a. As a test-team member, I want only the fields that have a value to show, and the `TC_RU_ID` always, so that a TrainCharacteristics with four values shows four fields.
     - 115b. As a test-team member, I want a plus beside each section subtitle that adds one of the section's other fields from a menu, with the cursor in it, so that I can set a value the file lacks.
116. As a test-team member, I want the Train tab to group its fields under the subtitles Basics, Brakes, Traction and Resistance, so that I find a value by topic.
117. As a test-team member, I want Basics to hold the train category, the name shown to the driver, the train length, the train weight, the maximum speed, the rolling stock, the engines, the wagons and the position of the last pantograph, so that the values I change most come first.
118. As a test-team member, I want Brakes to hold the braked weight percentage, the braking reaction time, the comfortable braking, the maximum regenerative force and the maximum regenerative power, so that every braking value is in one place.
119. As a test-team member, I want Traction to hold the comfortable acceleration, the traction reaction time, the departure procedure and the rotating mass factor, so that the driving values are together.
120. As a test-team member, I want Resistance to hold the three running resistance coefficients and the four tunnel coefficients, so that the physics values are together and out of the way.
121. As a test-team member, I want the General tab to hold `TC_RU_ID` and, under the subtitle ETCS, NC_TRAIN, NC_CDTRAIN and the axle load category, so that the identity of the railway undertaking and the ETCS categories are apart from the train data.
122. As a test-team member, I want each field to show its unit, such as m, t, km/h, %, m/s², N or W, so that I enter the value in the unit the file expects.
123. As a test-team member, I want NC_TRAIN, NC_CDTRAIN and the axle load category as choices with "Not set" first, so that I can only pick a value the XSD allows.
124. As a test-team member, I want the tab I chose to stay selected when I open another RangeLine, as the ServicePoint sidebar does, so that I can compare one value across TrainCharacteristics.
125. As a test-team member, I want an edit to change every RangeLine that names the same TrainCharacteristics, so that the file and the view agree.

### Editing values

126. As a test-team member, I want each field to store on every keystroke, as the ServicePoint fields do, so that the Review shows my change at once.
127. As a test-team member, I want a field to refuse a value outside its XSD type and say why under the field, so that the file never holds a value lint would reject.
128. As a test-team member, I want a refused value to stay in the field until I fix it, so that I do not lose what I typed.
129. As a test-team member, I want an emptied field to remove its attribute, so that "not set" in the sidebar means "absent" in the file.
130. As a test-team member, I want the train category limited to 10 characters with a hint saying so, so that I know the limit before I hit it.
131. As a test-team member, I want to type a duration as `45`, `45 s`, `2 min 30 s`, `1 h 15 min`, `1.5 h` or `1:30:00`, so that I can enter a reaction time or a departure procedure in the unit that fits it.
132. As a test-team member, I want `1:30` to mean 1 minute 30 seconds, so that the short form fits these fields, which are mostly seconds to a few minutes.
133. As a test-team member, I want a stored duration shown as hours, minutes and seconds, such as "1 h 15 min", so that I can read it without decoding `PT1H15M`.
134. As a test-team member, I want a hint with examples under a duration field, so that I know which forms it accepts.
135. As a test-team member, I want the attributes and child elements the sidebar does not show kept as they are, so that an edit never loses data the client does not model.

### Sidebar of a hollow line

136. As a test-team member, I want the sidebar of a hollow line to show the `TC_ID` and the version the JourneyProfile asks for, so that I know which file is missing.
137. As a test-team member, I want it to say "No matching file in the Journey.", so that I understand the hollow line.
138. As a test-team member, I want to upload the missing file from there, through the UploadPreview of the FileExplorer, so that I bring it in without leaving the JourneyView.
139. As a test-team member, I want to create the missing file from there with the ref's `TC_ID` and version, so that the line fills at once and I can fill in the values.

### Sidebar of a dashed line

140. As a test-team member, I want the sidebar of a dashed line to say that no TrainCharacteristics applies to these Rows, or to the whole Journey when the JourneyProfile has no TrainCharacteristicsRef, so that I understand the dashed line.
141. As a test-team member, I want to upload a TrainCharacteristics from there and have it apply from the first of those Rows on, so that one action both brings the file in and makes it apply.
142. As a test-team member, I want to create a TrainCharacteristics from there with a new `TC_ID`, and have it apply from the first of those Rows on, so that I can start one from scratch.
143. As a test-team member, I want the sidebar to switch to the new TrainCharacteristics after an upload or a create, so that I can fill in its values right away.

### Sidebar behaviour

144. As a test-team member, I want selecting a Row to close the TrainCharacteristics sidebar, and selecting a RangeLine to close the sidebar of a Row, so that one sidebar shows at a time.
145. As a test-team member, I want the add flow to close the TrainCharacteristics sidebar, so that adding a JourneyPoint works as it does today.
146. As a test-team member, I want every text of the view and the sidebar in English, German, French and Italian, so that the whole team can use it.

### Empty Journey file set

147. As a test-team member, I want the JourneyView with an empty Journey file set to show a centred message with an icon, a title, a short text and a button that opens the FileExplorer, so that I know where to start.

## Implementation Decisions

### What the client reads

- The ranges come from the JourneyProfile. For each SegmentProfileReference in order, the client takes its first TrainCharacteristicsRef, if any. A ref starts a range unless it names the same `TC_ID`, `TC_VersionMajor` and `TC_VersionMinor` as the range before. A range ends where the next range starts, or after the last SegmentProfileReference.
- SegmentProfileReferences before the first ref form one uncovered range. Without a ref, the uncovered range is the whole Journey.
- A range resolves to the TrainCharacteristics file with the same `TC_ID` and `TC_VersionMajor`. When the ref states `TC_VersionMinor`, the file's minor version must match, and a file without one counts as minor 0. A range that resolves to no file is unresolved.
- The `@location` of a TrainCharacteristicsRef is ignored. A range always starts at the RangeBoundary of its SegmentProfileReference. Both sources put every ref at `location="0"`.
- `TimingPointZoneReference`, `TrainCharacteristicsRef_NSPs` and the local overrides `@trainLength`, `@trainWeight` and `@trainMaxSpeed` on a ref are UnmodeledContent.
- The sidebar reads `TC_ID`, `TC_VersionMajor`, `TC_VersionMinor`, `TC_RU_ID` and every attribute of `TC_Features`.
- The store gets a projection of the ranges, each with its start and end SegmentProfileReference index, `TC_ID`, versions, the ref's `TC_RU_ID`, the file name it resolves to if any, and whether it is the uncovered range. It also gets a projection of the TrainCharacteristics of the Journey file set with their identity and attributes.

### What the sources hold

- TMS VAD (`resources/`) has one JourneyProfile with one TrainCharacteristicsRef, on its first SegmentProfileReference at `location="0.0"`, and one TrainCharacteristics with the four attributes `trainCategoryCode`, `trainLength`, `trainMaxSpeed` and `brakedWeightPercentage`.
- In the das_client mocks (`../DAS/sfera_mock`), 34 of the 36 JourneyProfiles with a ref have exactly one, on the first SegmentProfileReference at `location="0"`. Two repeat the same TrainCharacteristics on SegmentProfileReferences 1 and 2, and 1 to 4. Seven have no ref. No JourneyProfile in either source refers to two different TrainCharacteristics. Their 34 `TC_Features` set the same four attributes or fewer.
- So the view almost always shows one filled RangeLine over the whole Journey. The other states come from edits and from incomplete Journey file sets.

### Fields

Every `TC_Features` attribute of SFERA 4.00 is editable. The child elements are not, see #152.

| Tab     | Section    | Attribute                              | XSD type               | Unit    | Input                   |
| ------- | ---------- | -------------------------------------- | ---------------------- | ------- | ----------------------- |
| Train   | Basics     | `trainCategoryCode`                    | string, at most 10     |         | text                    |
| Train   | Basics     | `displayName`                          | string                 |         | text                    |
| Train   | Basics     | `trainLength`                          | unsignedShort          | m       | whole number 0 to 65535 |
| Train   | Basics     | `trainWeight`                          | unsignedShort          | t       | whole number 0 to 65535 |
| Train   | Basics     | `trainMaxSpeed`                        | unsignedShort          | km/h    | whole number 0 to 65535 |
| Train   | Basics     | `rollingStockType`                     | string                 |         | text                    |
| Train   | Basics     | `engines`                              | unsignedByte           |         | whole number 0 to 255   |
| Train   | Basics     | `wagons`                               | unsignedShort          |         | whole number 0 to 65535 |
| Train   | Basics     | `positionOfLastPantograph`             | distanceType, a double | m       | number                  |
| Train   | Brakes     | `brakedWeightPercentage`               | decimal, 0 to 500      | %       | number 0 to 500         |
| Train   | Brakes     | `brakingReactionTime`                  | duration               |         | duration                |
| Train   | Brakes     | `comfortableBraking`                   | double                 | m/s²    | number                  |
| Train   | Brakes     | `maximumRegenerativeForce`             | double                 | N       | number                  |
| Train   | Brakes     | `maximumRegenerativeBraking`           | double                 | W       | number                  |
| Train   | Traction   | `comfortableAcceleration`              | double                 | m/s²    | number                  |
| Train   | Traction   | `tractionReactionTime`                 | unsignedShort          | s       | whole number 0 to 65535 |
| Train   | Traction   | `departureProcedureDuration`           | duration               |         | duration                |
| Train   | Traction   | `rotatingMassFactor`                   | decimal                |         | number                  |
| Train   | Resistance | `rolloutCoefficientA`                  | double                 | N       | number                  |
| Train   | Resistance | `rolloutCoefficientB`                  | double                 | N·s/m   | number                  |
| Train   | Resistance | `rolloutCoefficientC`                  | double                 | N·s²/m² | number                  |
| Train   | Resistance | `trp_ae`, `trp_be`, `trp_aw`, `trp_bw` | decimal                |         | number                  |
| General |            | `TC_RU_ID` element                     | string                 |         | text                    |
| General | ETCS       | `NC_Train`                             | enumeration of 3       |         | choice                  |
| General | ETCS       | `NC_CDTrain`                           | enumeration of 11      |         | choice                  |
| General | ETCS       | `axleLoadCategory`                     | enumeration of 13      |         | choice                  |

- The labels come from the domain names, for example "Train length", "Zuglänge", "Longueur du train", "Lunghezza del treno". The branch `prototype/tc-tab` holds all four languages for every label, section, tab, hint and error. They move into the typed message catalogs, per ADR 0006.
- The tabs are Train and General, in German "Zug" and "Allgemein". The sections are Basics, Brakes, Traction, Resistance and ETCS, in German "Grunddaten", "Bremsen", "Traktion", "Widerstand" and "ETCS".

### Edit rules

- A field stores on every keystroke. A value that fails its type is not stored. The field keeps the text and shows the reason under itself:
  - "Enter a whole number."
  - "Enter a number."
  - "Allowed: 0–65535." or the field's own range
  - "At most 10 characters."
  - "Enter a duration, for example 45 s, 2 min 30 s or 1 h 15 min."
- An empty field removes its attribute from `TC_Features`. An emptied `TC_RU_ID` leaves the element with empty text, which lint reports.
- A choice offers "Not set" and the enumeration values in XSD order. "Not set" removes the attribute.
- A decimal accepts a comma or a point.
- An edit changes the TrainCharacteristics file only. It keeps the other attributes, the child elements of `TC_Features` and every other element in place.
- `TC_ID`, `TC_VersionMajor` and `TC_VersionMinor` are never editable here. The JourneyProfile refers to them.

### Durations

- `brakingReactionTime` and `departureProcedureDuration` accept a bare number of seconds, numbers with the units `h`, `std`, `min`, `m`, `s`, `sek` or `sec` in any combination, `m:ss` for minutes and seconds, and `h:mm:ss`. A comma works as a decimal point. Anything else is refused.
- The file stores the canonical XSD duration with the parts that are not zero, such as `PT45S`, `PT2M30S`, `PT1H15M` or `PT0.8S`. Zero is `PT0S`.
- The field shows a stored duration as `1 h 15 min 5 s`, leaving out the parts that are zero. A stored duration with years, months or days shows as it is in the file.

This came from the prototype, which tested these inputs:

| Typed              | Stored    | Shown      |
| ------------------ | --------- | ---------- |
| `45`, `45 s`       | `PT45S`   | 45 s       |
| `0,8 s`            | `PT0.8S`  | 0.8 s      |
| `2 min 30 s`       | `PT2M30S` | 2 min 30 s |
| `1 h 15 min`       | `PT1H15M` | 1 h 15 min |
| `1.5 h`, `1:30:00` | `PT1H30M` | 1 h 30 min |
| `1:30`             | `PT1M30S` | 1 min 30 s |
| `2h`               | `PT2H`    | 2 h        |
| `abc`, `1 h x`     | refused   |            |

### Creating and referring

- Create on a hollow line adds a TrainCharacteristics with the ref's `TC_ID`, `TC_VersionMajor` and, if the ref states one, `TC_VersionMinor`. Its `TC_RU_ID` is the ref's `TC_RU_ID`, or the company id the "Add Journey files" form would suggest. Its `TC_Features` is empty. It adds no ref, because the ref exists.
- Create on a dashed line or the hollow flap adds a TrainCharacteristics with a new `TC_ID`, `TC_` and 20 random letters and digits as the "Add Journey files" form makes it, `TC_VersionMajor="0"`, `TC_VersionMinor="0"`, the suggested `TC_RU_ID` and an empty `TC_Features`. It also adds a TrainCharacteristicsRef to the first SegmentProfileReference of the uncovered range.
- The new TrainCharacteristicsRef carries `TC_ID`, `TC_VersionMajor`, `TC_VersionMinor` when the file has one, `location="0"` and a `TC_RU_ID` child. It goes after `TimingPointConstraints`, `TemporaryConstraints` and `TemporarySignalConstraints` and before `ChangeReason` and `JP_ContextInformation`, as the XSD orders them.
- A created file has an empty Baseline, as every created JourneyFile does, and gets its file name the way the "Add Journey files" form names one.
- Creating a TrainCharacteristics here is allowed although the Journey file set has one. The refusal `trainCharacteristicsExists` of the "Add Journey files" form does not apply to these two actions.
- Upload opens the file picker and the UploadPreview of the FileExplorer, with all its rules. The JourneyView stays current.
  - Uploading from a hollow line adds no ref. A file with the matching `TC_ID` and version resolves the line by itself.
  - Uploading from a dashed line remembers the first SegmentProfileReference of the uncovered range. When the confirmed upload brings a TrainCharacteristics that was not in the Journey file set before, the client adds a ref to it there. With several new ones, it takes the first in file name order. A cancelled upload adds nothing.

### RangeLines

- The list of Rows becomes a grid with three columns while either RangeView is on: TrainCharacteristics lines, Segment lines and Rows. A column without lines has no width. The TrainCharacteristics column is outside, the Segment column inside, with a 2 px gap between them.
- TrainCharacteristics lines use the Lyne token `--sbb-color-autumn`. Segment lines keep `--sbb-color-brown` and become 1 px wide instead of 2 px.
- A TrainCharacteristics RangeLine stops 6 px short of its first and last Row, as a Segment line does. A filled line is a 2 px bar. A hollow line is a 3 px bar with a 1 px solid border and no fill. A dashed line is the same with a dashed border.
- The whole column cell of a line is the click target. Under the pointer, and while its sidebar is open, the bar widens to 5 px with a short transition and the cursor is a pointer. The background stays as it is.
- The label runs top to bottom like a Segment label, in autumn, regular weight, `0.75rem`, with a 9 px gap to the right edge so that the 5 px bar never reaches it. It shows the `TC_ID` on filled and hollow lines and nothing on a dashed one. A label that does not fit ends with an ellipsis, and the tooltip holds the full `TC_ID`.
- The Rows of a range are counted in grid rows of the list, so a TrainCharacteristics line also spans the placeholders that the SegmentView adds for SegmentProfiles without Rows.

### Flap

- The flap sits right below the "Segments" flap on the left edge of the JourneyView, without a gap and as wide, in autumn. It is filled while the view is on, and light while it is off.
- While the JourneyProfile has no TrainCharacteristicsRef, the flap has a dashed autumn border and no fill, on or off. A click then switches the view on and opens the sidebar of the uncovered range. Otherwise a click switches the view on or off.

### Sidebar

- The JourneyView's existing sidebar shows the TrainCharacteristics content when a RangeLine is selected. A Row selection, a RangeLine selection and the add flow exclude each other.
- The identity box at the top has a thin grey border and no colour. It shows the `TC_ID` and the version side by side in regular size, each with its label in small text below it on the left, and below them in small text one of these:
  - "Train Characteristics referenced in n segments", where n counts the SegmentProfileReferences that all ranges of this TrainCharacteristics cover. With n = 1 it reads "1 segment".
  - "No matching file in the Journey." on a hollow line.
- The tabs use the small Lyne tab group and keep their selection across RangeLines.
- A field shows when its attribute is set. The `TC_RU_ID` always shows. Each section subtitle has a plus that opens a Lyne menu of the section's hidden fields. A field added from the menu, or emptied by the user, stays while the same TrainCharacteristics is open, so that it does not vanish while the user types.

### Empty Journey file set

- With an empty Journey file set, the JourneyView shows a centred block: a large route icon, the title "No Journey loaded", a short text, and a primary button "Open the File explorer" that switches the workspace to the FileExplorer. It replaces the one-line message.

### Prototype

The branch `prototype/tc-tab` holds the prototype this spec settles. `?prototype=tc&tc=on` loads the TMS VAD sample with the view on, and `&scenario=` picks `one`, `late`, `shared`, `unresolved`, `none` or `nojourney`. Reference only, not merged. Its first commits show the rejected tab layout, with the JourneyView and the TrainCharacteristics as two tabs.

## Testing Decisions

A good test drives the client through the seam a user action goes through and asserts on what the user or the exported file sees: the ranges and TrainCharacteristics the store projects, and the XML text of the JourneyProfile and the TrainCharacteristics. It does not assert on private helpers or on how an edit walks the DOM.

- **WorkspaceStore.** The existing store specs, such as the times and kilometre store specs, load fixture files, call a store method and assert on the projection and the written XML. Cover at this seam:
  - the ranges of one ref, of repeated refs to the same TrainCharacteristics, of a change to another TrainCharacteristics part-way, of a ref after the first SegmentProfileReference with its uncovered range, of a JourneyProfile without a ref, and of a ref to a missing file;
  - version matching with and without `TC_VersionMinor`;
  - setting and clearing each kind of field, with the other attributes and the child elements of `TC_Features` untouched;
  - creating a missing TrainCharacteristics with the ref's identity, which resolves the range;
  - creating for an uncovered range, with the ref in XSD order among the siblings of the SegmentProfileReference;
  - an upload from a dashed line that adds the ref, and one that is cancelled.
- **Domain functions.** The existing domain specs, such as the ServicePoint times and TP_ID specs, test pure functions with plain values. Cover here: parsing and formatting durations with the table above, and the refusals of each field type at its limits.
- **Fixtures.** Add a JourneyProfile without a ref, one with a ref on a later SegmentProfileReference, and a TrainCharacteristics with child elements in `TC_Features`. The das_client mocks that repeat their ref on SegmentProfileReferences 1 to 4 are a model for the repeated case.
- No component spec exists for the JourneyView, and this spec adds none. Layout was judged in the prototype.

## Out of Scope

- Moving, adding or removing a RangeBoundary, and with it a second ref part-way through the Journey from the UI.
- Using a TrainCharacteristics that the Journey file set already has from a dashed line. A TrainCharacteristics that no ref points to shows only in the FileExplorer.
- The local overrides `@trainLength`, `@trainWeight` and `@trainMaxSpeed` on a TrainCharacteristicsRef, and its `@location`, `TimingPointZoneReference` and NSPs.
- The child elements of `TC_Features`: `Train_ATP_Systems`, `TractionForceCurve`, `BrakingForceCurve`, `Engine`, `VehicleData` and `TC_Features_NSPs`. They stay UnmodeledContent, recorded in #152 with the idea of a 2D graph view.
- Editing `TC_ID`, `TC_VersionMajor` or `TC_VersionMinor`, and rewriting refs to follow such a change.
- `datePublished`, `dateStartApplication` and `dateEndApplication` of a TrainCharacteristics, and `teltsi_KeeperShortNameVKM` in place of `TC_RU_ID`.
- A lint rule for any of this, such as an unresolved ref, an uncovered start, or an unreferenced TrainCharacteristics.
- Touch, tablet and mobile layouts, per ADR 0002.

## Further Notes

- Part of #142, which records `TC_Features` as unmodeled. Published as #153.
- The client glossary defines the TrainCharacteristics view and the RangeBoundary, and widens the RangeView to both kinds.
- The overview's out-of-scope line "TrainCharacteristics editing" no longer holds for the values. It still holds for the identity and the child elements.
- das_client reads the four attributes TMS VAD sends in `tc_features_dto.dart` and maps them in `sfera_model_mapper.dart`. das_client is on SFERA 3.00 and Sfera Explorer on 4.00, so measure before relying on any other attribute.
