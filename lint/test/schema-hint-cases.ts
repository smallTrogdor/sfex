/**
 * The case table for hints on schema diagnostics. Each case is one sentence of the engine that lint
 * matches: a fixture document that makes the engine write it, the message and the hint. The facade
 * test and the hint test read the same messages, so the hint test only sees sentences that the
 * engine writes.
 */
export interface SchemaHintCase {
  /** What the fixture document gets wrong. */
  readonly name: string;
  /** A fixture in `test/fixtures`. The engine finds exactly one problem in it. */
  readonly fixture: string;
  /** The engine's message for that problem. */
  readonly message: string;
  /** The hint that lint gives for the message. */
  readonly hint: string;
}

export const SCHEMA_HINT_CASES: readonly SchemaHintCase[] = [
  {
    name: 'a missing attribute',
    fixture: 'segment-profile-missing-attribute.xml',
    message: "Element 'TimingPoint': The attribute 'location' is required but missing.",
    hint: "Add the attribute 'location' to 'TimingPoint'.",
  },
  {
    name: 'an attribute that is not allowed',
    fixture: 'hints/attribute-not-allowed.xml',
    message: "Element 'SegmentProfile', attribute 'colour': The attribute 'colour' is not allowed.",
    hint: "Remove the attribute 'colour' from 'SegmentProfile'.",
  },
  {
    name: 'an unknown element',
    fixture: 'hints/unexpected-element-unknown.xml',
    message:
      "Element 'SP_Remarks': This element is not expected. Expected is one of ( SP_Points, SP_Areas, SP_Characteristics, SP_ContextInformation, SP_NextSP ).",
    hint: "Remove 'SP_Remarks' or move it. At this position the allowed elements are 'SP_Points', 'SP_Areas', 'SP_Characteristics', 'SP_ContextInformation', 'SP_NextSP'.",
  },
  {
    name: 'a repeated element',
    fixture: 'hints/unexpected-element-repeated.xml',
    message:
      "Element 'SP_Zone': This element is not expected. Expected is one of ( SP_Points, SP_Areas, SP_Characteristics, SP_ContextInformation, SP_NextSP ).",
    hint: "Remove 'SP_Zone' or move it. At this position the allowed elements are 'SP_Points', 'SP_Areas', 'SP_Characteristics', 'SP_ContextInformation', 'SP_NextSP'.",
  },
  {
    name: 'an element in the wrong order',
    fixture: 'hints/unexpected-element-wrong-order.xml',
    message: "Element 'SP_Points': This element is not expected. Expected is ( SP_Zone ).",
    hint: "Remove 'SP_Points' or move it. At this position the allowed element is 'SP_Zone'.",
  },
  {
    // The engine lists at most ten of the 17 children of `SP_Areas`.
    name: 'an unknown element at a position with more than ten allowed elements',
    fixture: 'hints/unexpected-element-many-allowed.xml',
    message:
      "Element 'SP_Remarks': This element is not expected. Expected is one of ( Platform, Tunnel, NoStoppingArea, AxleLoadSpeedProfile, PermittedBrakingDistanceArea, SwitchOffRegenerativeBrakeArea, SwitchOffEddyCurrentBrakeArea, SwitchOffEddyCurrentEmergencyBrakeArea, SwitchOffMagneticShoeBrakeArea, DAS_ModesUnavailabilityArea ).",
    hint: "Remove 'SP_Remarks' or move it. At this position the allowed elements include 'Platform', 'Tunnel', 'NoStoppingArea', 'AxleLoadSpeedProfile', 'PermittedBrakingDistanceArea', 'SwitchOffRegenerativeBrakeArea', 'SwitchOffEddyCurrentBrakeArea', 'SwitchOffEddyCurrentEmergencyBrakeArea', 'SwitchOffMagneticShoeBrakeArea', 'DAS_ModesUnavailabilityArea'.",
  },
  {
    name: 'an element after the last allowed child',
    fixture: 'hints/unexpected-element-after-last.xml',
    message: "Element 'IM_ID': This element is not expected.",
    hint: "Remove 'IM_ID' or move it. At this position no element is allowed.",
  },
  {
    name: 'a missing child',
    fixture: 'hints/missing-child.xml',
    message: "Element 'SP_Zone': Missing child element(s). Expected is ( IM_ID ).",
    hint: "Add 'IM_ID' inside 'SP_Zone'.",
  },
  {
    name: 'a missing child out of a choice',
    fixture: 'hints/missing-child-one-of.xml',
    message:
      "Element 'TrainCharacteristics': Missing child element(s). Expected is one of ( TC_RU_ID, teltsi_KeeperShortNameVKM ).",
    hint: "Add one of 'TC_RU_ID', 'teltsi_KeeperShortNameVKM' inside 'TrainCharacteristics'.",
  },
  {
    name: 'text in an element that may contain only elements',
    fixture: 'hints/text-not-allowed.xml',
    message:
      "Element 'SegmentProfile': Character content other than whitespace is not allowed because the content type is 'element-only'.",
    hint: "Remove the text inside 'SegmentProfile'. It may contain only elements.",
  },
  {
    name: 'an element in an element that may contain only text',
    fixture: 'hints/elements-not-allowed.xml',
    message:
      "Element 'IM_ID': Element content is not allowed, because the type definition is simple.",
    hint: "Remove the elements inside 'IM_ID'. It may contain only text.",
  },
];
