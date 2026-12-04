// SFERA journey domain.
//
// Element and attribute names come from SFERA_v3.00.xsd. The editor models the
// fields it edits directly; everything else that a parsed message carried is
// kept on an `OpaqueXml` tree so the exporter can write it back verbatim.

/**
 * Minimal serialisable XML tree. The adapter in `data-access` parses into and
 * serialises from this shape so the domain stays free of browser APIs.
 */
export interface OpaqueXmlElement {
  readonly kind: 'element';
  readonly name: string;
  readonly attributes: readonly { readonly name: string; readonly value: string }[];
  readonly children: readonly OpaqueXmlNode[];
}

export interface OpaqueXmlText {
  readonly kind: 'text';
  readonly value: string;
}

export type OpaqueXmlNode = OpaqueXmlElement | OpaqueXmlText;

export interface Journey {
  journeyProfile: JourneyProfile;
  segmentProfiles: SegmentProfile[];
  trainCharacteristics: TrainCharacteristics[];
}

export interface JourneyProfile {
  /** `<TrainIdentification>` payload kept opaque; display helpers summarise it. */
  trainIdentification?: OpaqueXmlElement;
  /** `JP_Status` attribute. */
  status?: string;
  /** `JP_Version` attribute. Kept as a string for round-trip preservation. */
  version?: string;
  segmentProfileReferences: SegmentProfileReference[];
  /** Children that the editor does not yet model (General_JP_Information, etc.). */
  opaqueChildren?: readonly OpaqueXmlNode[];
  /** Extra attributes outside of JP_Status / JP_Version. */
  opaqueAttributes?: readonly { readonly name: string; readonly value: string }[];
}

export interface SegmentProfile {
  /** SP_ID attribute. */
  id?: string;
  /** SP_VersionMajor attribute. */
  majorVersion?: string;
  /** SP_VersionMinor attribute. */
  minorVersion?: string;
  /** SP_Name attribute. */
  name?: string;
  /** SP_Length attribute (metres). */
  lengthMeters?: number;
  /** datePublished attribute. */
  datePublished?: string;
  /** SP_Zone and any element children the editor does not yet model. */
  opaqueChildren?: readonly OpaqueXmlNode[];
  /** Extra attributes outside of the modelled set. */
  opaqueAttributes?: readonly { readonly name: string; readonly value: string }[];
}

export interface SegmentProfileReference {
  /** SP_ID from SegmentProfileIdentification_ComplexType. */
  targetId?: string;
  /** SP_VersionMajor attribute. */
  majorVersion?: string;
  /** SP_VersionMinor attribute. */
  minorVersion?: string;
  /** SP_Direction attribute. */
  direction?: string;
  trainCharacteristicsRefs: TrainCharacteristicsRef[];
  /** SP_Zone plus any constraints or context children not modelled directly. */
  opaqueChildren?: readonly OpaqueXmlNode[];
  opaqueAttributes?: readonly { readonly name: string; readonly value: string }[];
}

export interface TrainCharacteristics {
  /** TC_ID attribute. */
  id?: string;
  /** TC_VersionMajor attribute. */
  majorVersion?: string;
  /** TC_VersionMinor attribute. */
  minorVersion?: string;
  /** datePublished attribute. */
  datePublished?: string;
  /** TC_RU_ID / teltsi_KeeperShortNameVKM choice and TC_Features kept opaque. */
  opaqueChildren?: readonly OpaqueXmlNode[];
  opaqueAttributes?: readonly { readonly name: string; readonly value: string }[];
}

export interface TrainCharacteristicsRef {
  /** TC_ID from TC_Identifier_ComplexType. */
  targetId?: string;
  /** TC_VersionMajor attribute. */
  majorVersion?: string;
  /** TC_VersionMinor attribute. */
  minorVersion?: string;
  /** location attribute (distanceType from SFERA, kept as string). */
  location?: string;
  /** trainLength attribute (integer metres). */
  trainLength?: number;
  /** trainWeight attribute (integer, SFERA units). */
  trainWeight?: number;
  /** trainMaxSpeed attribute (integer, SFERA units). */
  trainMaxSpeed?: number;
  /** TC_RU_ID choice, TimingPointZoneReference and NSPs kept opaque. */
  opaqueChildren?: readonly OpaqueXmlNode[];
  opaqueAttributes?: readonly { readonly name: string; readonly value: string }[];
}

export function createEmptyJourney(): Journey {
  return {
    journeyProfile: { segmentProfileReferences: [] },
    segmentProfiles: [],
    trainCharacteristics: [],
  };
}

/** Short identifier used by the shell top bar when a JP is loaded. */
export function describeJourneyProfile(journeyProfile: JourneyProfile): string {
  const trainId = describeTrainIdentification(journeyProfile.trainIdentification);
  const version = journeyProfile.version ? `v${journeyProfile.version}` : 'no version';
  const status = journeyProfile.status ?? 'no status';
  return [trainId, version, status].join(' · ');
}

function describeTrainIdentification(element: OpaqueXmlElement | undefined): string {
  if (!element) return 'TrainIdentification missing';
  const summary = element.attributes.map(({ name, value }) => `${name}=${value}`).join(' ');
  return summary.length > 0 ? summary : element.name;
}

/** Pure counter used by the store and features to display reference counts. */
export function countSegmentProfileReferencesTo(
  journeyProfile: JourneyProfile,
  segmentProfileId: string,
): number {
  return journeyProfile.segmentProfileReferences.filter(
    (reference) => reference.targetId === segmentProfileId,
  ).length;
}

export function countTrainCharacteristicsReferencesTo(
  journeyProfile: JourneyProfile,
  trainCharacteristicsId: string,
): number {
  let count = 0;
  for (const spr of journeyProfile.segmentProfileReferences) {
    for (const ref of spr.trainCharacteristicsRefs) {
      if (ref.targetId === trainCharacteristicsId) count += 1;
    }
  }
  return count;
}
