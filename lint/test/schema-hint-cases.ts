/**
 * The case table for hints on schema diagnostics. Each case is one sentence of the engine that lint
 * matches: a fixture document that makes the engine write it, the message and the hint. The test
 * in `src/shell/hint-cases.test.ts` runs the engine on each fixture, so every case is a sentence
 * that the engine writes.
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
  {
    name: 'an attribute value outside an enumeration',
    fixture: 'hints/enumeration-attribute.xml',
    message:
      "Element 'SegmentProfile', attribute 'SP_Status': [facet 'enumeration'] The value 'Unknown' is not an element of the set {'Valid', 'Invalid'}.",
    hint: "Change the value of the attribute 'SP_Status' of 'SegmentProfile' to one of 'Valid', 'Invalid'.",
  },
  {
    name: 'an element value outside an enumeration',
    fixture: 'hints/enumeration-element.xml',
    message:
      "Element 'SignalFunction': [facet 'enumeration'] The value 'Exit' is not an element of the set {'entry', 'exit', 'intermediate', 'advance', 'block', 'protection', 'trainProtection', 'groupMain', 'groupIntermediate', 'groupMainAndIntermediate', 'standAloneIndicator', 'trainDestinationOnlySignal', 'intermediateExitSignal', 'entryAndExit', 'entryAndBlock', 'further', 'lxProtectionSignal', 'distantOrRepeater', 'laneChange'}.",
    hint: "Change the value of 'SignalFunction' to one of 'entry', 'exit', 'intermediate', 'advance', 'block', 'protection', 'trainProtection', 'groupMain', 'groupIntermediate', 'groupMainAndIntermediate', 'standAloneIndicator', 'trainDestinationOnlySignal', 'intermediateExitSignal', 'entryAndExit', 'entryAndBlock', 'further', 'lxProtectionSignal', 'distantOrRepeater', 'laneChange'.",
  },
  {
    name: 'a value that does not match a pattern',
    fixture: 'hints/pattern.xml',
    message:
      "Element 'IM_ID': [facet 'pattern'] The value 'zz99' is not accepted by the pattern '[0-9A-Z]{4}'.",
    hint: "Change the value of 'IM_ID' to match the pattern '[0-9A-Z]{4}'.",
  },
  {
    name: 'a value with the wrong length',
    fixture: 'hints/length.xml',
    message:
      "Element 'teltsi_AgainstBooked': [facet 'length'] The value has a length of '4'; this differs from the allowed length of '5'.",
    hint: "Change the value of 'teltsi_AgainstBooked' to exactly 5 characters.",
  },
  {
    name: 'a value that is too short',
    fixture: 'hints/length-min.xml',
    message:
      "Element 'MessageIdentifier': [facet 'minLength'] The value has a length of '0'; this underruns the allowed minimum length of '1'.",
    hint: "Lengthen the value of 'MessageIdentifier' to at least 1 character.",
  },
  {
    name: 'a value that is too long',
    fixture: 'hints/length-max.xml',
    message:
      "Element 'teltsi_OperationalTrainNumber': [facet 'maxLength'] The value has a length of '9'; this exceeds the allowed maximum length of '8'.",
    hint: "Shorten the value of 'teltsi_OperationalTrainNumber' to at most 8 characters.",
  },
  {
    name: 'a value above the maximum',
    fixture: 'hints/range-max-inclusive.xml',
    message:
      "Element 'NID_C': [facet 'maxInclusive'] The value '1024' is greater than the maximum value allowed ('1023').",
    hint: "Change the value of 'NID_C' to at most 1023.",
  },
  {
    name: 'a value below the minimum',
    fixture: 'hints/range-min-inclusive.xml',
    message:
      "Element 'NID_C': [facet 'minInclusive'] The value '-1' is less than the minimum value allowed ('0').",
    hint: "Change the value of 'NID_C' to at least 0.",
  },
  {
    name: 'a value of the wrong type',
    fixture: 'hints/wrong-type.xml',
    message:
      "Element 'SegmentProfile', attribute 'SP_Length': 'long' is not a valid value of the atomic type 'distanceType'.",
    hint: "Change the value of the attribute 'SP_Length' of 'SegmentProfile' to a valid 'distanceType'.",
  },
  {
    name: 'a value of the wrong type where the type has no name',
    fixture: 'hints/wrong-type-local.xml',
    message:
      "Element 'TimingPoint', attribute 'TP_priority': 'high' is not a valid value of the local atomic type.",
    hint: "Change the value of the attribute 'TP_priority' of 'TimingPoint' to a valid value of its type. The XSD declares the type inside the attribute, so the type has no name.",
  },
  {
    // libxml2 rejects whitespace around a date-time value, which the XSD allows (README, known
    // limitations). The hint names both changes.
    name: 'a date-time value with whitespace around it',
    fixture: 'hints/wrong-type-spaced.xml',
    message:
      "Element 'EarliestEndDateTime': ' 2026-01-01T00:00:00Z ' is not a valid value of the atomic type 'xs:dateTime'.",
    hint: "Change the value of 'EarliestEndDateTime' to a valid 'xs:dateTime' without whitespace around it.",
  },
];
