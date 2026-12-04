# 010 — `workspace/data-access/workspace-store`

Part of `README.md`. Blocks 020, 040, 050, 060.

## Context

The POC kept the journey in a module-global object. The real app needs one
owner of the current `Journey` scoped to the workspace route, exposing
readonly signals and intention-revealing commands — matching the
state-and-provider section of `docs/agents/frontend-architecture.md`.

## Scope

- New `workspace/data-access/workspace-store.ts` with a signal-based service.
- Public readonly signals: `journeyProfile`, `segmentProfiles`,
  `trainCharacteristics`, and derived `segmentProfileReferences`.
- Commands (not setters):
  - `addSegmentProfile(sp)`, `updateSegmentProfile(id, patch)`,
    `deleteSegmentProfile(id)`
  - `addTrainCharacteristics(tc)`, `updateTrainCharacteristics(id, patch)`,
    `deleteTrainCharacteristics(id)`
  - `appendSegmentProfileReference(spId)`,
    `changeSegmentProfileReferenceTarget(sprIndex, spId)`,
    `moveSegmentProfileReference(sprIndex, delta)`,
    `removeSegmentProfileReference(sprIndex)`
  - `addTrainCharacteristicsRef(sprIndex, ref)`,
    `updateTrainCharacteristicsRef(sprIndex, refIndex, patch)`,
    `removeTrainCharacteristicsRef(sprIndex, refIndex)`
  - `replaceJourney(journey)` for the import path
- Delete guards throw a typed error when a definition is still referenced.
- Expose `index.ts` with the service and its command/error types.

## Out of scope

- No persistence. No undo/redo. No multi-journey. No XML.
- No HTTP. No worker.

## Acceptance criteria

- Provided at the workspace shell boundary, not `providedIn: 'root'`.
- All writable signals are private. All public signals are readonly.
  Deep objects are not mutated after being returned to callers.
- Colocated `workspace-store.spec.ts` covers each command, the delete guards,
  and the derived reference counts.
- Sheriff passes without exceptions.
