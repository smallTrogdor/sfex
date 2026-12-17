# Research: how the client's DOM-as-state scales

Date: 2026-12-17. Client at commit `e0f10c9`. Chromium headless through Playwright, on an Apple silicon Mac.

This file measures what the client costs per step today and how each step grows with the size of the Journey and with the content the client models. It makes no design decisions. Client ADR 0001 keeps the XML documents as the state. Issue #129 holds the earlier estimate of 16 ms per keystroke, measured on the spike branch after map lookups that never reached `main`.

## Short answers

1. One keystroke in the name of a Service Point already takes longer than one frame on the fixture Journey (532 JourneyPoints). The store call alone takes 22 ms. In the production build the browser reports 96 ms from the keystroke to the next paint. At 2× the fixture it reports 208 ms, and at 10× it reports 3.0 s.
2. The 100 ms mark lies at about 1× in the production build. In the test build the fitted curve crosses 100 ms at about 815 JourneyPoints, or 1.5×. The 16 ms mark lies below the fixture: the fit puts it at about 270 JourneyPoints.
3. The fastest-growing cost is not copy, serialization, lint or change detection. It is the lookup of each SegmentProfile for its SegmentProfileReference, which scans every SegmentProfile. One edit runs that lookup five times, so the keystroke grows with exponent 1.66 in Journey size. At 10× the five steps that run it add up to about 2.5 s, the whole keystroke within measurement noise.
4. Replacing that scan with a map cuts the 10× keystroke from 2,386 ms to 347 ms and the 1× keystroke from 53 ms to 32 ms. This was measured as a what-if and not committed.
5. Copying every document per edit costs 2.5 ms at 1× and 27 ms at 10×. Serializing every file costs 4.4 ms at 1× and 48 ms at 10×. Both grow linearly and each is 1 to 2 % of a keystroke at 10×. Dropping the copy, #129 part 1, is not the biggest win today. After the map fix, reading every JourneyPoint once instead of three times is the next win, about 120 ms at 10×.
6. Memory does not grow per edit. The heap after 100 edits matches the heap after 10, and earlier document sets are collected. Two full document sets stay alive: the current one and the one from import.
7. Lint is the largest single block on the main thread: 77 ms at 1× and 4.7 s at 10×, as one long task 150 ms after the last keystroke. It grows with exponent 1.8, faster than the file size.

## Method

### Synthetic Journeys

`client/bench/generate-journeys.mjs` writes the Journeys into `client/tmp/bench/journeys/`, which git ignores. Nothing generated goes into `resources/`.

- Journey size: the JourneyProfile repeats all 391 SegmentProfileReferences k times, for k = 1, 2, 5 and 10. Each repeat after the first refers to a copy of the SegmentProfile with a new SP_ID. SP_ID allows 32 characters and the fixture uses all 32, so the copy overwrites the first characters (`B1…`) instead of appending. The times of a repeat move one day later per repeat, and only the last repeat keeps `End_of_Journey`. Lint reports no problem on these Journeys.
- Modeled content: `today` keeps the files as they are. `points` adds one Signal per KilometreReferencePoint and NetworkSpecificPoint, the 595 and 76 that #129 names, so the index reads 1,203 JourneyPoints at 1×. `all` also adds one Signal per NetworkSpecificParameter, 995 more, for 2,198 JourneyPoints at 1×. The extra Signals stand in for JourneyPoints that a fuller model would index. They add 63 schema-validation problems per 1×.

### Measurements

- M1, store benchmark: `client/src/app/workspace/data-access/workspace-store.bench.ts` drives `WorkspaceStore` through its public API: upload, edits, Review texts, export. It times the steps of `applyChange` on throwaway copies with the same functions the store calls, then times the real call and each `computed` the views read. It forces garbage collection and reads the heap and the DOM counters through the Chrome DevTools Protocol.
- M2, page benchmark: `client/src/app/workspace/shell/workspace-page/workspace-page.bench.ts` renders `WorkspacePage` with the Journey view shown at 1440 × 900. It times the store call, `detectChanges(false)`, a forced layout and the wait for the next frame.
- M3, production calibration: `client/bench/keystroke.mjs` serves `ng build`. It uploads the Journey through the file picker, selects the middle Service Point and types five characters into its name, with a pause after each key that is longer than the lint delay. The Event Timing API gives the time from each keystroke to the next paint, and the Long Tasks API gives the lint runs.
- M4, what-if: the three scans in `lookUpJourney` (`sfera-xml-lookup.ts:33`), `readSegmentBoundaries` (`journey-projection.ts:67`) and `missingSegmentProfiles` (`journey-import.ts:229`) were replaced with a map keyed on SP_ID and both versions, and M1 and M2 were run again on today 1× and 10×. The change was reverted.

M1 and M2 run in the same real Chromium as the unit tests, through `@vitest/browser-playwright`, not in jsdom. The test build is Angular dev mode. M3 shows that the production build is 1.3 to 1.9 times slower to paint than the M2 total, because M2 stops before Lyne's elements render and the browser paints.

Each value is the median of 15 runs at 1× and 2×, 5 runs at 5× and 3 runs at 10×. Exponents come from a least-squares fit of t = a · kᵇ on a log-log scale over the four sizes. An exponent of 1 is linear and 2 is quadratic.

`npm run bench` in `client/` runs M1 and M2 and prints the tables. M3 needs `npm run build` first, then `node bench/keystroke.mjs`.

## Results

### Journey size, today's content (M1, M2)

| Step, ms | 1× | 2× | 5× | 10× | Exponent |
| --- | ---: | ---: | ---: | ---: | ---: |
| JourneyPoints | 532 | 1,064 | 2,660 | 5,320 | |
| SegmentProfiles | 391 | 782 | 1,955 | 3,910 | |
| MB of XML | 1.1 | 2.2 | 5.5 | 11.0 | |
| **Keystroke in the store** | | | | | |
| Copy all files | 2.5 | 4.9 | 13 | 27 | 1.04 |
| Index in `applyChange` | 11 | 31 | 149 | 520 | 1.69 |
| Index again in `keepEndOfJourney` | 10 | 30 | 150 | 490 | 1.69 |
| Store call total | 22 | 66 | 306 | 1,029 | 1.67 |
| **What the views read after it** | | | | | |
| `journeyPoints`, the projection | 9.6 | 29 | 144 | 492 | 1.71 |
| `segmentBoundaries` | 5.1 | 20 | 122 | 453 | 1.95 |
| `missingSegmentProfiles` | 6.1 | 24 | 143 | 569 | 1.97 |
| `suggestedPrimaryLocationCode` | 1.6 | 3.2 | 8.5 | 19 | 1.07 |
| `reviewFiles`, with serialization | 4.4 | 8.6 | 22 | 48 | 1.03 |
| **Keystroke in the page** | | | | | |
| Store call | 24 | 73 | 328 | 1,139 | 1.68 |
| Change detection | 26 | 80 | 347 | 1,228 | 1.66 |
| Layout | 0.6 | 1.1 | 2.5 | 4.9 | 0.91 |
| Store, change detection and layout | 51 | 154 | 677 | 2,371 | 1.66 |
| **Other steps** | | | | | |
| Lint, texts ready | 77 | 225 | 1,234 | 4,673 | 1.80 |
| Import: lint reads the Source files | 31 | 45 | 116 | 232 | 0.89 |
| Import: confirm, which parses and lints | 164 | 418 | 2,181 | 8,214 | 1.71 |
| First render of the Journey view | 239 | 423 | 1,149 | 2,803 | 1.07 |
| Move to another SegmentProfile | 33 | 94 | 449 | 1,507 | 1.67 |
| Add a Signal | 32 | 95 | 450 | 1,527 | 1.68 |
| Delete a Service Point | 32 | 95 | 447 | 1,524 | 1.68 |
| Review diff of the JourneyProfile | 1.1 | 1.2 | 2.5 | 4.5 | 0.64 |
| Export | 30 | 55 | 145 | 289 | 1.00 |
| **Memory** | | | | | |
| Heap after import, MB | 17 | 21 | 31 | 48 | |
| Heap after the edits, MB | 18 | 23 | 35 | 56 | |
| Lint WebAssembly memory growth, MB | 1.1 | 2.2 | 5.5 | 11.0 | |

Every step that indexes the Journey grows with an exponent between 1.6 and 2. Copy, serialization, export, layout and the first render grow linearly. The JourneyProfile at 10× is 1.5 MB, and the Review diff of it stays under 5 ms because the edits change few lines.

### Modeled content (M1, M2)

| Journey | JourneyPoints | Store call | Store, change detection and layout | First render | Lint |
| --- | ---: | ---: | ---: | ---: | ---: |
| today 1× | 532 | 22 | 51 | 239 | 77 |
| points 1× | 1,203 | 31 | 65 | 344 | 74 |
| all 1× | 2,198 | 42 | 91 | 657 | 77 |
| today 5× | 2,660 | 306 | 677 | 1,149 | 1,234 |
| points 5× | 6,015 | 353 | 770 | 2,007 | 1,254 |
| all 5× | 10,990 | 437 | 883 | 3,229 | 1,282 |
| today 10× | 5,320 | 1,029 | 2,371 | 2,803 | 4,673 |
| points 10× | 12,030 | 1,112 | 3,038 | 4,777 | 4,774 |
| all 10× | 21,980 | 1,355 | 2,792 | 6,981 | |

Values are in ms. At the same Journey size, every modeled JourneyPoint adds about 24 µs to a keystroke at 1×, and the cost grows linearly with the number of JourneyPoints. The first render grows the most with modeled content: at all 10× the Journey view has 21,980 Rows and 270,117 DOM elements and takes 7.0 s to its first frame. Lint barely changes, because the files grow by only 5 to 30 %.

For all 10× the store call comes from M2. The store benchmark on all 10× ended with a closed browser page and wrote no result. It was not investigated. The moves in the `points` and `all` modes are left out, because the first generator gave the synthetic Signals the same ids in every SegmentProfile, so most moves were refused with `signalIdInUse`. The generator in this branch makes the ids unique.

### Production build (M3)

| Journey | Keystroke to paint | Input handler | Long tasks per keystroke | Import |
| --- | ---: | ---: | --- | ---: |
| today 1× | 96 | 39 | about 90, 50, then lint 90 | 1,313 |
| today 2× | 208 | 94 | about 110, 90, then lint 245 | 1,961 |
| today 5× | 848 | 387 | about 420, 425, then lint 1,250 | 4,969 |
| today 10× | 3,032 | 1,410 | about 1,470, 1,570, then lint 4,650 | 13,792 |
| all 1× | 152 | 53 | about 85, 60, then lint 98 | 1,656 |

Values are in ms. The input handler is the store call, and the second long task is the change detection that the zoneless scheduler runs after it. Lint follows as one long task 150 ms after the key.

### What-if: SegmentProfiles in a map (M4)

| Step, ms | today 1×, main | today 1×, map | today 10×, main | today 10×, map |
| --- | ---: | ---: | ---: | ---: |
| Index in `applyChange` | 10.8 | 5.8 | 520 | 73 |
| Index again in `keepEndOfJourney` | 10.3 | 5.0 | 490 | 61 |
| Store call total | 22 | 13 | 1,029 | 163 |
| `journeyPoints` | 9.6 | 4.8 | 492 | 60 |
| `segmentBoundaries` | 5.1 | 0.4 | 453 | 5.5 |
| `missingSegmentProfiles` | 6.1 | 0.3 | 569 | 3.4 |
| Page: store, change detection and layout | 51 | 30 | 2,371 | 336 |
| Page: to the next frame | 53 | 32 | 2,386 | 347 |
| Move to another SegmentProfile | 33 | 19 | 1,507 | 220 |

With the map the index grows almost linearly, 5.8 to 73 ms for 10 times the Journey. Copy, serialization and lint do not change. At 10× the keystroke that remains consists of three reads of every JourneyPoint, about 190 ms, the template work of change detection, about 90 ms, the copy, 27 ms, and layout.

## Findings by question

### At what size does one keystroke exceed 16 ms and 100 ms?

It exceeds 16 ms on the fixture Journey in every measurement: 22 ms in the store alone, 51 ms with change detection in the test build, 96 ms to paint in the production build. It reaches 100 ms at about 1× in production and at about 1.5× in the test build. With the map from M4, the test build would cross 100 ms at about 3×, judged from 32 ms at 1× and 347 ms at 10×.

### Which step dominates at 10×?

The SegmentProfile lookup, which runs inside indexing, `segmentBoundaries` and `missingSegmentProfiles`. Lint is the largest single task, but it runs 150 ms after the last keystroke and does not delay a keystroke, unless the next keystroke comes while lint runs. At 10× lint blocks the main thread for 4.7 s each time the user pauses. Copy, serialization and change detection's own template work are each under 100 ms at 10×.

### Does memory grow per edit?

No. In every mode the heap after the second batch of edits matched the heap after the first within 1 MB, and the DOM counters reported the same number of documents. The document set from before the edits was collected. The set from import was not: two full sets stay alive, 7,826 documents at 10×. The second set most likely sits in the cached value of the `stagedResult` computed, which keeps the import result until something reads it again. This was not confirmed. Lint's WebAssembly memory grows by about the size of the XML it lints and does not shrink.

### Copy or serialization?

Neither is the biggest cost. The copy costs 27 ms per edit at 10× and serialization 48 ms. Serialization runs on every edit only while Review or something else reads `currentTexts`, and once per lint run. Dropping the copy, as #129 part 1 proposes, saves about 1 % of a 10× keystroke today and about 8 % after the map fix. Reading the JourneyPoints once instead of three times saves more: about 120 ms of the 347 ms after the map fix.

## Open points

- Lint grows with exponent 1.8 while its input grows linearly. `lint-engine.md` measured schema validation of a 5.9 MB file at about 90 ms in Node, so a rule across files is the likely cause. It was not profiled.
- The first render grows linearly but reaches 2.8 s at today 10× and 7.0 s at all 10×. The Journey view renders every Row.
- The crash of the store benchmark on all 10×.
- Why the import document set stays alive.
