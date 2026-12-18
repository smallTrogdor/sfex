# Journey editor: upload and export

Part of the [Journey editor spec](./overview.md). How the JourneyFiles of one Journey file set enter the client and leave it again.

## User Stories

1. As a test-team member, I want to upload the JourneyProfile, SegmentProfile and TrainCharacteristics files of one Journey file set at once, so that I can start editing.
2. As a test-team member, I want BareSourceFiles to be accepted, so that I can upload the files I already have.
3. As a test-team member, I want a file that is not well-formed XML to be skipped with a notice, so that one broken file does not block the others.
4. As a test-team member, I want a file with an unsupported root element to be skipped with a notice, so that I know why it is missing.
5. Moved to lint as #42: a JourneyProfile that references a SegmentProfile I did not upload.
6. Moved to lint as #43: a SegmentProfile that the JourneyProfile does not reference.
7. Moved to lint as #44: a JourneyProfile that constrains a TimingPoint its SegmentProfile does not contain.
8. As a test-team member, I want to export every JourneyFile of the Journey file set as one zip file, so that I can use the edited files in tests.
9. As a test-team member, I want exported files to keep their original file names, so that I can replace the originals.
10. As a test-team member, I want everything the editor does not model to stay unchanged in the export, so that I can trust the editor with real files.
11. As a test-team member, I want an untouched file to export with the same content it had on upload, so that I can trust the export. Start tags that span several lines may come out on one line.

## Implementation Decisions

- Each upload replaces the whole set of files.
- The editor skips a file only when it is not well-formed XML or its root is not the root of a JourneyProfile, a SegmentProfile or a TrainCharacteristics. It accepts every other file, also with invalid content, because fixing such files is one reason to use the editor. Lint reports invalid content. The projection shows what it can resolve and leaves out what it cannot.
- Export leaves out an inserted SegmentProfile without JourneyPoints, and leaves its SegmentProfileReference out of the exported JourneyProfile. The editor keeps both.
- An uploaded SegmentProfile without JourneyPoints exports as usual, and the SegmentProfileReference of a SegmentProfile that was not uploaded stays.
