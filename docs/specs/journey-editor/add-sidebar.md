# Journey editor: add sidebar

Part of the [Journey editor spec](./overview.md). Adding a JourneyPoint: pick a type, fill it in, place the ghost row.

## User Stories

31. As a test-team member, I want an add action that opens a sidebar listing the JourneyPoint types I can add, so that I can start from one place.
32. As a test-team member, I want to search the JourneyPoint types in that sidebar, so that I find the right type when more types exist.
33. As a test-team member, I want to fill in every field of a new Service Point or Signal before placing it, so that I add it complete in one go.
34. As a test-team member, I want to drag the new JourneyPoint into the Journey view to place it, so that it lands where I need it.
35. As a test-team member, I want a new Service Point to get a TimingPoint, a TAF_TAP_Location and a JourneyProfile constraint in one step, so that all files change together.
36. As a test-team member, I want a new Service Point to stop by default, so that the constraint has a sensible value.
37. As a test-team member, I want a new TP_ID to be generated as `TP_` followed by 20 random letters and digits, so that it never clashes with an existing one.
38. As a test-team member, I want a new Signal to get a physical signal id of `SIG_` followed by 20 random letters and digits, so that the Signal is valid before I name it.
39. As a test-team member, I want a new Service Point to get the lowest unused five-digit primary location code, so that its location code is unique.

<!-- The story numbers jump here. -->

70. As a test-team member, I want the ghost row's preview to show the SegmentProfile the new JourneyPoint will land in, so that I know where it lands. It names no location and no kilometre.

<!-- The story numbers jump here. -->

77. As a test-team member, I want an optional Kilometre reference field in the add sidebar, so that a new JourneyPoint gets the kilometre I know. Left empty, the new JourneyPoint gets an interpolated one, or none in a SegmentProfile without reference points.

## Implementation Decisions

- The add sidebar has an optional "Kilometre reference" field. A filled field becomes the `kmRef` of the new JourneyPoint's reference point. An empty field means the placement rule applies.
- New Service Points use country code CH.
