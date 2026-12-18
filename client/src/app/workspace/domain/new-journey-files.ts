import type { TrainCharacteristicsRef } from './train-characteristics';
import type { JourneyFileRoot } from './journey-file-root';
import { versionKey } from './version-match';
import { randomCharacters } from './random-id';

/** The version that a created JourneyFile starts with, as major and as minor version. */
export const NEW_VERSION = '0';

/** What identifies a SegmentProfile, and what a SegmentProfileReference names. */
export interface SegmentProfileIdentification {
  readonly spId: string;
  readonly versionMajor: string;
  /** Absent when the SegmentProfile or the reference has no minor version. */
  readonly versionMinor?: string;
}

/** A SegmentProfile of the Journey file set, as a created JourneyProfile references it. */
export interface ExistingSegmentProfile extends SegmentProfileIdentification {
  /** The `IM_ID` of its `SP_Zone`. Absent when the SegmentProfile has none. */
  readonly imId?: string;
}

/** A SegmentProfile that the Add JourneyFiles flow creates. */
export interface NewSegmentProfile extends SegmentProfileIdentification {
  /** The `SP_Length` in metres, as the user typed it. */
  readonly length: string;
}

/** The values of the Add JourneyFiles form. */
export interface NewJourneyFiles {
  /** The file name of the JourneyProfile. Absent when the flow creates none. */
  readonly journeyProfileFileName?: string;
  /** The `TC_ID` of the TrainCharacteristics. Absent when the flow creates none. */
  readonly trainCharacteristicsId?: string;
  readonly segmentProfiles: readonly NewSegmentProfile[];
  /** The `IM_ID` of the `SP_Zone` of every new SegmentProfile. */
  readonly imId: string;
  /** The `TC_RU_ID` of the TrainCharacteristics. */
  readonly ruId: string;
}

/** What the Journey file set holds that limits what the Add JourneyFiles flow may create. */
export interface JourneyFileSetInventory {
  readonly hasJourneyProfile: boolean;
  readonly hasTrainCharacteristics: boolean;
  /** The SegmentProfiles of the Journey file set in upload order. */
  readonly segmentProfiles: readonly ExistingSegmentProfile[];
}

/** Why the Add JourneyFiles flow creates nothing. */
export type CreateRefusal =
  | { readonly reason: 'incomplete' }
  | { readonly reason: 'journeyProfileExists' }
  | { readonly reason: 'trainCharacteristicsExists' }
  | {
      readonly reason: 'segmentProfileExists';
      /** The `SP_ID` of each new SegmentProfile whose identity is taken. */
      readonly spIds: readonly string[];
    };

/** One created JourneyFile: its name, its root and its text. */
export interface NewJourneyFile {
  readonly fileName: string;
  readonly root: JourneyFileRoot;
  readonly content: string;
}

const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';
const INDENT = '    ';

export function generateSegmentProfileId(random: () => number): string {
  return `SP_${randomCharacters(20, random)}`;
}

export function generateTrainCharacteristicsId(random: () => number): string {
  return `TC_${randomCharacters(20, random)}`;
}

/** A JourneyProfile has no ID, so its file name gets the random characters. */
export function generateJourneyProfileFileName(random: () => number): string {
  return identifiedFileName(`JP_${randomCharacters(20, random)}`, NEW_VERSION, NEW_VERSION);
}

/** The names of the files the form creates, in the order they enter the Journey file set. */
export function newJourneyFileNames(request: NewJourneyFiles): string[] {
  return [
    ...(request.journeyProfileFileName === undefined ? [] : [request.journeyProfileFileName]),
    ...request.segmentProfiles.map(({ spId, versionMajor, versionMinor }) =>
      identifiedFileName(spId.trim(), versionMajor, versionMinor),
    ),
    ...(request.trainCharacteristicsId === undefined
      ? []
      : [identifiedFileName(request.trainCharacteristicsId, NEW_VERSION, NEW_VERSION)]),
  ];
}

/**
 * Whether the form creates one file or more, every `SP_Length` is a number above 0, and every
 * required ID has text.
 */
export function isCompleteNewJourneyFiles(request: NewJourneyFiles): boolean {
  const { journeyProfileFileName, trainCharacteristicsId, segmentProfiles } = request;
  const createsFile =
    journeyProfileFileName !== undefined ||
    trainCharacteristicsId !== undefined ||
    segmentProfiles.length > 0;
  return (
    createsFile &&
    segmentProfiles.every(({ spId, length }) => spId.trim() !== '' && isLength(length)) &&
    (segmentProfiles.length === 0 || request.imId.trim() !== '') &&
    (trainCharacteristicsId === undefined || request.ruId.trim() !== '')
  );
}

/**
 * Why the files may not be created, or nothing when they may. The Journey file set keeps one
 * JourneyProfile and one TrainCharacteristics, and a created SegmentProfile never takes the
 * identity of another.
 */
export function refuseNewJourneyFiles(
  request: NewJourneyFiles,
  journeyFileSet: JourneyFileSetInventory,
): CreateRefusal | undefined {
  if (!isCompleteNewJourneyFiles(request)) {
    return { reason: 'incomplete' };
  }
  if (request.journeyProfileFileName !== undefined && journeyFileSet.hasJourneyProfile) {
    return { reason: 'journeyProfileExists' };
  }
  if (request.trainCharacteristicsId !== undefined && journeyFileSet.hasTrainCharacteristics) {
    return { reason: 'trainCharacteristicsExists' };
  }
  const taken = new Set(journeyFileSet.segmentProfiles.map(identityKey));
  const spIds = new Set<string>();
  for (const segmentProfile of request.segmentProfiles) {
    const key = identityKey(segmentProfile);
    if (taken.has(key)) {
      spIds.add(segmentProfile.spId.trim());
    }
    taken.add(key);
  }
  return spIds.size > 0 ? { reason: 'segmentProfileExists', spIds: [...spIds] } : undefined;
}

/**
 * The content of each file the form creates. A JourneyProfile has an empty `TrainIdentification`
 * and references every SegmentProfile of the Journey file set in the given order, then the new ones
 * in form order. A TrainCharacteristics has an empty `TC_Features`. Lint reports what such a file
 * still lacks.
 */
export function buildNewJourneyFiles(
  request: NewJourneyFiles,
  existing: readonly ExistingSegmentProfile[],
): NewJourneyFile[] {
  const imId = request.imId.trim();
  const segmentProfiles = request.segmentProfiles.map((segmentProfile) => ({
    ...segmentProfile,
    spId: segmentProfile.spId.trim(),
  }));
  const files: NewJourneyFile[] = [];
  if (request.journeyProfileFileName !== undefined) {
    files.push({
      fileName: request.journeyProfileFileName,
      root: 'JourneyProfile',
      content: write([
        '<JourneyProfile>',
        `${INDENT}<TrainIdentification/>`,
        ...[
          ...existing,
          ...segmentProfiles.map((segmentProfile) => ({ ...segmentProfile, imId })),
        ].flatMap((segmentProfile) => [
          `${INDENT}<SegmentProfileReference${identification(segmentProfile)}>`,
          ...zone(segmentProfile.imId, INDENT + INDENT),
          `${INDENT}</SegmentProfileReference>`,
        ]),
        '</JourneyProfile>',
      ]),
    });
  }
  for (const segmentProfile of segmentProfiles) {
    files.push({
      fileName: identifiedFileName(
        segmentProfile.spId,
        segmentProfile.versionMajor,
        segmentProfile.versionMinor,
      ),
      root: 'SegmentProfile',
      content: write([
        `<SegmentProfile${identification(segmentProfile)}${attribute('SP_Length', segmentProfile.length.trim())}>`,
        ...zone(imId, INDENT),
        '</SegmentProfile>',
      ]),
    });
  }
  if (request.trainCharacteristicsId !== undefined) {
    files.push(
      newTrainCharacteristicsFile({
        id: request.trainCharacteristicsId,
        versionMajor: NEW_VERSION,
        versionMinor: NEW_VERSION,
        ruId: request.ruId,
      }),
    );
  }
  return files;
}

/**
 * A TrainCharacteristics with the given identity and `TC_RU_ID` and an empty `TC_Features`, named
 * as the Add JourneyFiles form names one.
 */
export function newTrainCharacteristicsFile(identity: TrainCharacteristicsRef): NewJourneyFile {
  const { id, versionMajor, versionMinor, ruId } = identity;
  return {
    fileName: identifiedFileName(id, versionMajor, versionMinor),
    root: 'TrainCharacteristics',
    content: write([
      `<TrainCharacteristics${attribute('TC_ID', id)}${attribute('TC_VersionMajor', versionMajor)}${versionMinor === undefined ? '' : attribute('TC_VersionMinor', versionMinor)}>`,
      `${INDENT}<TC_RU_ID>${escape(ruId.trim())}</TC_RU_ID>`,
      `${INDENT}<TC_Features/>`,
      '</TrainCharacteristics>',
    ]),
  };
}

/**
 * `<id>_v<major>.<minor>.xml`, without the minor version when there is none. A character of the
 * ID that is no letter, digit, dot, hyphen or underscore becomes a hyphen.
 */
function identifiedFileName(id: string, versionMajor: string, versionMinor?: string): string {
  const version = [versionMajor, ...(versionMinor === undefined ? [] : [versionMinor])].join('.');
  return `${id}_v${version}.xml`.replace(/[^A-Za-z0-9._-]/g, '-');
}

/** Whether the text is a decimal number above 0. `SP_Length` takes no other notation of a number. */
function isLength(length: string): boolean {
  const text = length.trim();
  return /^\d+(\.\d+)?$/.test(text) && Number(text) > 0;
}

function identityKey({ spId, versionMajor, versionMinor }: SegmentProfileIdentification): string {
  return JSON.stringify([spId.trim(), versionKey(versionMajor), versionKey(versionMinor)]);
}

/** The `SP_ID` and the versions as attributes of a SegmentProfile or of a reference to it. */
function identification({
  spId,
  versionMajor,
  versionMinor,
}: SegmentProfileIdentification): string {
  return (
    attribute('SP_ID', spId) +
    attribute('SP_VersionMajor', versionMajor) +
    (versionMinor === undefined ? '' : attribute('SP_VersionMinor', versionMinor))
  );
}

/** The lines of an `SP_Zone` with the `IM_ID`, or no line without one. */
function zone(imId: string | undefined, indent: string): string[] {
  return imId === undefined
    ? []
    : [
        `${indent}<SP_Zone>`,
        `${indent}${INDENT}<IM_ID>${escape(imId)}</IM_ID>`,
        `${indent}</SP_Zone>`,
      ];
}

function attribute(name: string, value: string): string {
  return ` ${name}="${escape(value)}"`;
}

function escape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function write(lines: readonly string[]): string {
  return [DECLARATION, ...lines].join('\n') + '\n';
}
