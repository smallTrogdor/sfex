Blocked by: lint-accepted-roots-export

## Problem Statement

The test team needs to create and change SFERA XML files without hand-editing XML. The web client today only renders a design-system demonstration. There is no way to open a SFERA file, change it, see what is wrong with it, or save it. The files involved are not limited to one shape: they include the six SFERA message elements, the three bare profile roots, the ground-to-board event payload, and Related Train Information. A single editor has to cover all of them, because the team touches more than one root. The people who will use the editor are domain experts, not developers, so an editor that exposes raw XML tag names and attribute names will fail its users.

## Solution

Introduce a generic SFERA editor inside the existing workspace. The editor opens a SFERA file, holds it as a structural document in memory, lets the user change its elements and attributes, runs lint continuously, shows diagnostics against the parts of the document they describe, and lets the user download the current state. The editor is schema-blind: it does not consult the SFERA XSD when offering choices. It relies on live lint diagnostics to point out what is wrong and where. Lint tells the editor which root elements are accepted; non-well-formed input is refused at open time.

For every accepted root, the editor offers an outline surface: a structural view of the document, inline diagnostics against the offending nodes, and an inspector for the selected node's attributes and text content. For the three bare profile roots, the editor additionally offers a canvas surface laid out around domain concepts: an ordered pearl-chain for a JourneyProfile, grouped tab sections for a SegmentProfile, and an accordion property sheet for a TrainCharacteristics. The two surfaces switch through a tab group, share one selection, and operate on the same in-memory document.

## User Stories

1. As a test-team member, I want to open an existing SFERA file from disk, so that I can continue work on a document someone has already produced.
2. As a test-team member, I want to be told what is wrong with a file that fails to parse, so that I can decide whether to repair it elsewhere before opening it here.
3. As a test-team member, I want the editor to refuse a file whose root is not a SFERA accepted root, so that I never silently edit a document the rest of the toolchain will reject.
4. As a test-team member, I want to start a new document from a chosen accepted root, so that I can create a SFERA file without opening a template first.
5. As a test-team member, I want to see the document as a structural outline, so that I can navigate its elements without reading raw XML.
6. As a test-team member, I want element names and attribute names shown in words my team uses, so that I am not reading internal identifiers.
7. As a test-team member, I want to select any element in the outline, so that I can focus the inspector on it.
8. As a test-team member, I want to see the selected element's attributes and text content as labeled form fields, so that I can change them without knowing XML.
9. As a test-team member, I want to add an attribute to the selected element by name, so that I can introduce attributes the editor has no schema knowledge of.
10. As a test-team member, I want to remove an attribute by clearing its field, so that I do not have to look up a separate delete action.
11. As a test-team member, I want to add a child element to the selected element, so that I can grow the document structurally.
12. As a test-team member, I want to delete the selected element, so that I can remove a part of the document.
13. As a test-team member, I want to reorder elements among their siblings, so that order-sensitive sections of a SFERA file reflect the sequence I intend.
14. As a test-team member, I want to undo the last change, so that I can recover from a mistake.
15. As a test-team member, I want to redo an undone change, so that I can step forward again after undoing.
16. As a test-team member, I want undo and redo bound to the keyboard, so that I do not have to reach for the mouse to recover from a small mistake.
17. As a test-team member, I want live diagnostics against the document I am editing, so that I know immediately when a change broke something.
18. As a test-team member, I want each diagnostic shown next to the element it concerns, so that I do not need to translate a location into my current view.
19. As a test-team member, I want a panel listing every diagnostic in one place, so that I can see how much is wrong at a glance.
20. As a test-team member, I want to click a diagnostic in the panel and have the editor select the element it refers to, so that I can jump straight to a problem.
21. As a test-team member, I want to download the current document as XML, so that I can hand it to another tool or save it for later.
22. As a test-team member, I want to download even when diagnostics are present, so that I can save incomplete work and pick it up later.
23. As a test-team member, I want the download warning me when diagnostics are present, so that I never save broken work by accident.
24. As a test-team member, I want the download to keep the original filename when I opened a file, so that I can overwrite the file I came from.
25. As a test-team member, I want a new document to download under a filename derived from its root, so that I do not have to invent a name at save time.
26. As a test-team member, I want round-trip to preserve parts of the file I did not change, so that reopening and resaving a file does not rewrite content I never touched.
27. As a test-team member, I want round-trip to preserve XML comments and processing instructions, so that notes and directives in the file are not lost.
28. As a test-team member, I want round-trip to preserve namespace prefixes, so that documents that use them continue to work in the rest of the toolchain.
29. As a JourneyProfile editor, I want a pearl-chain representation of the ordered segment references, so that the route reads as a journey rather than a list of XML elements.
30. As a JourneyProfile editor, I want to select a bead on the pearl-chain, so that the detail panel shows the attributes and children of that segment reference.
31. As a JourneyProfile editor, I want to add, remove, and reorder beads on the pearl-chain, so that I can change the route without leaving the canvas.
32. As a SegmentProfile editor, I want the segment's attributes grouped as a header area, so that the identity of the profile is visible at a glance.
33. As a SegmentProfile editor, I want tab sections for the direct child blocks of the profile, so that points, areas, characteristics, context information, and the next-segment pointer each have their own working area.
34. As a TrainCharacteristics editor, I want the top-level identity and version attributes grouped as a header area, so that the identifying fields are always visible.
35. As a TrainCharacteristics editor, I want the feature sub-elements shown as accordion sections, so that I can expand only the features I am currently changing.
36. As a bare-profile editor, I want to switch between the canvas and the outline for the same document, so that I can fall back to a structural view when the canvas does not surface the field I need.
37. As a bare-profile editor, I want my selection preserved when I switch surface, so that moving between canvas and outline does not lose my place.
38. As a workspace visitor, I want an empty state offering an open-file action and a create-new action, so that I know how to start when I arrive at the app without a document loaded.
39. As a workspace visitor, I want the empty state to list the accepted roots, so that I can see my options before committing to open or create.
40. As a test-team member, I want the download button and the open button to be available while I am editing, so that I do not have to navigate away to switch to another document.
41. As a maintainer, I want the editor to consume lint's accepted-root list rather than carry its own, so that any future change to that list applies to the editor without a code change here.
42. As a maintainer, I want all edits to flow through a single document store, so that undo, redo, lint runs, and selection stay coherent.
43. As a maintainer, I want parsing and serialization confined to the integration boundary, so that the rest of the editor never depends on browser XML APIs.
44. As a maintainer, I want the domain model of the editor to be independent of Angular, so that future capabilities can reuse the same tree operations.

## Implementation Decisions

- The editor is schema-blind in this increment. It does not consult the SFERA XSD when offering choices. Element names and attribute names a user adds are passed through to lint, which reports what is wrong. A future schema-aware capability belongs to lint, not the editor, and is out of scope here.
- The editor consumes the accepted roots from lint's public contract (see the companion spec). The editor does not duplicate the list.
- Opening a file first checks well-formedness. Non-well-formed input is refused with a dialog that shows the parser's message; the user's previous state is preserved. A well-formed file whose root is not accepted is refused with the same wording lint uses for its accepted-root diagnostic. These two refusals are separate paths with separate messages.
- Creating a new document asks the user to choose an accepted root, then creates a document containing exactly the root element. No children, no attributes. Lint will immediately report what the document is missing; the editor does not seed fabricated values.
- The in-memory document is a generic XML tree with element, attribute, text, comment, and processing-instruction node kinds, preserving namespace prefixes and declarations. The tree is plain data with pure operations. It does not depend on Angular, on the browser DOM, on signals, or on persistence.
- Parsing input to the tree and serializing the tree back to XML happen at the data-access boundary, not in features. Features and presentation never touch browser XML APIs directly.
- A single document store in workspace data-access owns the current document, the current filename (when opened from disk), the selected node, and the undo/redo history. The store is provided once at the workspace shell boundary. Features and presentation read it through readonly signals and mutate it through intention-revealing commands.
- Commands include: open from file, create new from an accepted root, change an attribute value, remove an attribute, change text content, add a child element, remove an element, move an element among its siblings, select a node, undo, redo, and produce the download payload. Each command is one history step. Internal mutations never bypass this surface.
- Empty attribute values are stored as absent, not as empty strings. Clearing a field removes the attribute. This mirrors the existing single-journey spec's stance that optional values remain absent.
- Undo/redo is snapshot-based, bounded at 100 steps, cheapest because the tree is plain data. `Ctrl+Z` and `Ctrl+Shift+Z` are wired at the shell. No other keyboard shortcuts in this increment.
- A single lint adapter in workspace data-access is the only caller of the lint component. It re-runs lint on a 300-millisecond debounce after the document changes and cancels in-flight runs that are superseded. It exposes the current diagnostics as a readonly signal.
- Schema-validation diagnostics are mapped to nodes by their XPath. The editor computes the XPath of each node from the tree shape, matching lint's XPath format. Accepted-root diagnostics attach to the document root. Well-formedness diagnostics cannot appear for the in-editor document because non-well-formed input is refused at open time.
- The workspace shell presents two surfaces inside a tab group: an outline surface and a canvas surface. Both surfaces operate on the same document store and the same selection.
- The outline surface is available for every accepted root. It shows a collapsible structural tree with inline diagnostic badges and an inspector panel for the selected node. The inspector lists the node's present attributes as labeled form fields, offers a free-text input for adding a new attribute by name, shows text content as a labeled field when the node has text content, and renders diagnostics against the current selection beneath the fields.
- The canvas surface is available only for the three bare profile roots. For any other accepted root, the tab group shows only the outline.
- The JourneyProfile canvas uses a pearl-chain as the ordered spine of segment references. Selecting a bead selects the matching element in the shared selection. Adding, removing, and reordering act on the shared document store. The selected bead's detail panel sits below the pearl-chain. If the chosen pearl-chain component cannot carry selection, add, remove, and reorder, fall back to a reorderable card list with the same semantics.
- The SegmentProfile canvas shows the segment's attributes as a header area and uses tab sections keyed to the direct child blocks the SFERA XSD defines for a SegmentProfile. Each tab lists its direct children as cards.
- The TrainCharacteristics canvas shows the top-level identity and version attributes as a header area and uses accordion sections keyed to the direct feature sub-elements.
- Selection is a single signal on the document store. Every surface, every panel, and every diagnostic link reads and writes the same selection. Switching tab does not clear it.
- The diagnostics panel lists every diagnostic from the current lint run, with its hint when lint provides one, and with the originating root displayed. Clicking an entry sets the selection to the element the diagnostic refers to.
- Download is always enabled. When diagnostics are present, a prominent alert next to the download button summarizes the counts by lint rule. Download produces XML using the parsed tree, under the current filename if opened from disk, otherwise under a filename derived from the current root element name with the `.xml` extension.
- Round-trip preserves every node kind the in-memory tree represents, including comments, processing instructions, and namespace prefixes. Regions of the document that were not mutated serialize to the bytes they were parsed from. Mutated subtrees serialize with a consistent indentation.
- Human-readable labels for element and attribute names live in a single workspace label mapping. Unknown names fall back to the raw element or attribute name. A small initial seed covers the obvious top-level terms for bare profile canvases; the full convention list will replace the seed when provided. Labels are a presentation concern and never influence the document model.
- The workspace is organized into features that cooperate through the document store and the lint adapter: file open, download, and new-from-root; the outline surface; the diagnostics panel; and one feature per bare-profile canvas. Features do not import each other. The shell composes them on one page.
- The existing single-journey domain model in the workspace is removed as part of this change. The editor does not depend on it; its test coverage is covered by the new store seam. A short decision record captures three outcomes of this spec: the generic XML tree as the editor's internal model, lint as the owner of the accepted-root list, and the deliberate schema-blind stance of this increment.
- Styling and controls come from the SBB design system in use across the client. Build custom layout only where the design system does not already cover a requirement. Follow the existing client build, typing, and architecture checks.

## Testing Decisions

- Test observable behavior at external contracts. Do not test private helpers, Angular component internals, class layout, or the shape of the DOM produced by presentation components.
- The primary seam is the document store together with the lint adapter in workspace data-access. One seam covers: open from file, new from root, well-formedness refusal, accepted-root refusal, every mutation command, selection, undo and redo, debounced lint runs, superseded-run cancellation, diagnostic-to-node XPath matching, download payload for both the opened-filename case and the new-document case, round-trip preservation of comments, processing instructions, namespace prefixes, and unmutated regions, and attribute removal on empty value. The seam surface is readonly signals and intention-revealing commands; tests subscribe to the signals and issue commands, never reach into the parsed representation.
- A second seam at the workspace shell covers cross-feature integration: opening a file causes the outline to reflect the tree, selecting a node updates the inspector and highlights it in the active surface, the canvas tab appears only for the three bare profile roots, switching surface preserves selection, clicking a diagnostic in the panel sets selection, and the download control is always enabled with an alert when diagnostics are present. This seam exercises the shell composition only; it does not re-test the store behaviors.
- Colocated tests at the pure XML tree operations in the workspace domain cover parse, serialize, XPath derivation, and each structural operation. These are cheap and framework-independent; they anchor the store tests.
- Presentation components get narrow, focused tests at their public inputs, outputs, and rendered behavior. In particular, each bare-profile canvas is tested at its own public component for how it renders a representative document, how selection flows in and out, and how add, remove, and reorder affect the document. These tests use the document store as a test double or as its real self; they do not reach into a different feature.
- Prior art: the existing workspace domain tests run framework-independent assertions with the global test APIs. Store and shell tests follow the existing Angular unit-test style backed by Vitest. Lint integration tests use realistic XML for each accepted root, including a representative bare-profile fixture already present in the project materials, kept compact.
- Lint debounce and cancellation are tested with fake timers, not wall-clock sleeps.
- Undo and redo are tested at the command surface: a series of commands followed by undo returns the readable signals to their earlier values, redo advances them again, a new command after undo truncates the redo tail, and the bounded history drops the oldest step on overflow.
- The accepted-root refusal test confirms the editor consumes lint's exported accepted-root list rather than a local copy by exercising at least one root through both sides.
- Run the existing client lint, architecture verification tests, unit tests, and the build before declaring the change complete. Run lint component's own test suite because it ships a new public export consumed by the editor.

## Out of Scope

- Any schema-aware behavior in the editor, such as allowed-children pickers, required-attribute pickers, attribute-value validation lists, type-aware form controls, or auto-insertion of required children. Lint reports what is wrong; the editor does not pre-filter choices.
- A raw XML text view. The editor edits a parsed tree.
- Drag-and-drop file open, paste XML from the clipboard, multi-document document sets, and persistence of any kind, including browser storage and remembered filenames across sessions.
- Additional canvases beyond the three bare profile roots. Messages, the ground-to-board event payload, and Related Train Information render through the outline surface only in this increment.
- Keyboard shortcuts beyond undo and redo. Delete-key removal, arrow-key navigation, Ctrl+O for open, and Ctrl+S for download are not wired in this increment.
- Error recovery for non-well-formed input, including best-effort tree reconstruction, line-and-column inline editing, or partial document loading.
- Lint integration surfaces beyond live diagnostics against the open document, such as cross-document checks, fix-it actions that apply a hint automatically, or diagnostic suppression.
- Multi-journey editing, shared profile libraries, cross-document references, and integration with any back-end service.
- Changes to the SFERA XSD, to the engine inside lint, or to the schema-hint classifier beyond the small public-export change in the companion spec.
- Internationalization. All user-visible strings ship in English in this increment.

## Further Notes

The accepted-root list for the editor is the one lint exposes through the companion spec. Do not re-list the roots in editor code. The glossary term is accepted root.

The glossary vocabulary for bare profiles is already settled: Journey, JourneyProfile, SegmentProfile, SegmentProfileReference, TrainCharacteristics, TrainCharacteristicsRef. Use these terms in user-visible labels, test names, and code comments. Avoid synonyms the glossary avoids.

The workspace glossary describes a single Journey being edited. In this increment, that framing is extended: the editor is the shared surface for all accepted roots, not only a Journey. The Journey framing continues to apply when the open root is a JourneyProfile and when the JourneyProfile canvas is active. No change to the workspace glossary is required here; a future increment that reshapes multi-document work will revisit it.

The SFERA XSD files remain unmodified. Project documentation uses original wording rather than copying specification text or XSD annotations.

The single-journey domain model introduced by the earlier spec is removed by this change. That earlier spec remains a correct historical description of its own increment; the removal is explicit here because the editor's generic tree replaces it rather than extends it.

Publication target: a GitHub issue in smallTrogdor/sfex labeled ready-for-agent. The companion spec `lint-accepted-roots-export.md` is also published and listed as the blocker.
