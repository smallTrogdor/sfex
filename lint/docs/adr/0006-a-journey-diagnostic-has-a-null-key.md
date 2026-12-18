# A diagnostic about the whole Journey file set has a null key

Issue #43 adds the domain rule `journey-profile-present`, which warns when the Journey file set has no JourneyProfile. Until then every diagnostic sat on one document, and its `key` named that document. A missing JourneyProfile belongs to no document, so we decided that a diagnostic about the whole Journey file set has `key: null` and no line or path. Every other diagnostic type keeps a required `key`, so a caller null-checks only the types that can be about the Journey file set.

## Considered options

- Put the warning on one document of the Journey file set, such as the first SegmentProfile. We rejected it because the choice is arbitrary, and the document set has no order. The user would look in that file for a problem it does not have.
- Use an empty string as the key. We rejected it because an empty string reads like a document key that a caller chose. The model already writes "absent, never an empty string" for `hint`.
- Report no separate diagnostic, and add "The Journey file set has no SegmentProfileReference" to the warning of each unreferenced SegmentProfile. We rejected it because a Journey file set with only a TrainCharacteristics file would get no warning at all, and the message could not tell a missing JourneyProfile from a JourneyProfile without references.

## Consequences

- The engine counts the JourneyProfile elements of each document as a fact, so the rule can tell "no JourneyProfile" from "a JourneyProfile without references".
- An empty document set gives one `journey-profile-present` warning, because the rule needs no special case for it.
- The Review step of the client lists diagnostics per file, so it drops a diagnostic with `key: null`. A later change has to show it outside any file.
