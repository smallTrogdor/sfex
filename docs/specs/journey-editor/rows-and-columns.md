# Journey editor: Rows and columns

Part of the [Journey editor spec](./overview.md). What the Journey view shows for each JourneyPoint, and the search that jumps to a Row.

## User Stories

### Journey view

12. As a test-team member, I want to see all Service Points and Signals of the journey in one list, so that I can read the journey top to bottom.
13. As a test-team member, I want JourneyPoints ordered by the SegmentProfileReference order of the JourneyProfile and then by location, so that the list follows the train.
14. As a test-team member, I want JourneyPoints at the same location to keep their order from the files, so that the order is stable.
15. As a test-team member, I want each Service Point to show its Kilometre reference, name, abbreviation and stop, skip or pass instruction, so that I can check it without opening it.
16. As a test-team member, I want each Signal to show its Kilometre reference, Signal name and functions, so that I can check it without opening it.
17. As a test-team member, I want JourneyPoints without a SegmentProfile column, so that the list stays about the journey. The Segment view shows the SegmentProfiles.
18. As a test-team member, I want a TimingPoint without a JourneyProfile constraint to stay hidden, because it is not a Service Point of this journey.

### Rows

80. As a test-team member, I want the Journey view to look like the journey table of das_client, with Rows that touch and a thin line between them, so that I recognise the Journey I will see on the tablet.
81. As a test-team member, I want a Service Point Row to be taller than a Signal Row, so that I find the Service Points at a glance.
82. As a test-team member, I want the name of a Service Point in bold on the left and its abbreviation after it in the same size, lighter and grey, so that I read the name first and still find the abbreviation.
83. As a test-team member, I want the functions of a Signal on the left in regular weight and its Signal name on the right in regular weight, so that the Signal names form one column I can scan.
84. As a test-team member, I want the Journey pearl chain to run through every Row, with a filled circle at a stop, a hollow circle at a skipped stop and no circle at a pass, so that I see where the train stops without reading.
85. As a test-team member, I want stop, skip or pass as a small chip at the right edge of a Service Point Row, so that I can tell a pass from a missing instruction.

### Search

19. As a test-team member, I want to search for a Service Point or Signal by name, so that I can find it in a long journey.
20. As a test-team member, I want search to match the abbreviation, the location code, the TP_ID and the Signal name too, so that I can find JourneyPoints by any identifier I know.
21. As a test-team member, I want a search result to take me to the matching JourneyPoint, so that I can edit it right away.

### Kilometre column

72. As a test-team member, I want the Kilometre reference first on every Row, before the Journey pearl chain and the name, in a lighter font and with one decimal, so that the list reads like the journey table of das_client. A JourneyPoint with two Kilometre references shows both within the normal height of the Row, and one without shows an empty column.

## Implementation Decisions

### Rows

- A Row has these columns from left to right: the Kilometre reference, the Journey pearl chain, the main text, the stop, skip or pass chip, and the Signal name. A Service Point Row leaves the Signal name column empty, and a Signal Row leaves the chip column empty.
- A Service Point Row is 64 px high and a Signal Row 44 px, as in das_client. The text of a Service Point Row sits at the bottom of the Row. Rows touch, and a 1 px line separates them. A Row has no rounded corners and no background of its own. A hovered Row and the selected Row get a background.
- The main text of a Service Point Row is the name in bold at 1.25 rem. The abbreviation follows it after 1.25 rem of room, at the same size, in weight 300 and a grey lighter than the secondary text. There is no dot between them. A Service Point without a name shows its abbreviation as the name, or its TP_ID when it has neither, and then no second abbreviation.
- The main text of a Signal Row is the functions of the Signal in regular weight at 1.125 rem, in the language of the user interface, joined with " / ". A Signal without a function shows a note in grey italics in their place, in the language of the user interface.
- The Signal name is in regular weight at 1.125 rem and ends 7 rem before the right edge of the Row. A Signal without a Signal name shows nothing there.
- The Journey pearl chain is a 2 px vertical line in the text colour through the middle of its column, without a break from the first Row to the last. A Service Point with `Stopping_Point` has a filled 14 px circle on it, one with `Skipped_Stopping_Point` a hollow one, and one with `Passing_Point` or no instruction has none. The circle sits level with the name.
- The stop, skip or pass instruction is also a chip of the smallest Lyne size at the right edge of a Service Point Row, with the label in the language of the user interface. A value the client does not know shows as it is in the file. The chip is to be revised when more JourneyPoint types come.
- The whole Row is one button that selects it. The Delete key on a focused Row asks to delete it. A Row has no other control.
- The prototype on `prototype/journey-card-das-table` confirmed this layout as its variant A on 2026-12-14.

### Which JourneyPoints get a Row

- A second TimingPoint or Signal with the same id in one SegmentProfile, or a second TimingPointConstraints on one TP_ID in one SegmentProfileReference, gets no Row. The first one, in document order, gets the Row, and the Row does not mention the duplicate. Lint reports it in #44, #45 and #46. Editing the duplicate is in #125.

### Kilometre column

- The Kilometre reference of a JourneyPoint is the `kmRef` of each `KilometreReferencePoint` whose `location` equals, as a number, the location of its TimingPoint or Signal in the same SegmentProfile, in document order. This is how das_client reads it, and client ADR 0005 records it. There is no interpolation for display: a JourneyPoint without one shows an empty column. A `kmRef` that is not a number is left out, and lint reports it.
- Those reference points are part of the JourneyPoint and go wherever it goes. A reference point at a location without a JourneyPoint, a kilometre board, is Unmodeled content.
- The Journey order is unchanged. The Kilometre reference plays no part in it.
- The Row shows the Kilometre reference in its first column, before the Journey pearl chain: right-aligned, tabular numerals, a light weight, a smaller size than the name, one line per value with a line height that keeps two values within the height of the Row, one decimal, no unit. The prototype on `prototype/50-kilometre` confirmed this layout. The delete dialog, the search hint, the ghost row and the live region name no position.
