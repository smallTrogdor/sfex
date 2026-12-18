/*
 * What import makes of one SourceFile, and the rules that decide it (ADR 0007). The engine reads
 * the parts of the SourceFile, and `importParts` turns them into JourneyFiles, so the client and
 * lint follow the same rules.
 */
import { isAcceptedRoot, isJourneyFileRoot, type JourneyFileRoot } from './accepted-root';

/** One file given to Sfera Explorer, as the client gets it by upload. */
export interface SourceFile {
  readonly fileName: string;
  /** The XML as bytes, in the encoding that the file declares. */
  readonly content: Uint8Array;
}

/** One static SFERA file that import yields from a SourceFile. */
export interface JourneyFile {
  readonly root: JourneyFileRoot;
  readonly fileName: string;
  /**
   * The file as a standalone document. A BareSourceFile keeps its bytes. A lifted one is UTF-8
   * and carries the namespace declarations in scope on it in the message.
   */
  readonly content: Uint8Array;
}

/**
 * A JourneyFile that import yields but keeps out of the Journey file set because of its status.
 */
export interface SkippedFile {
  readonly root: JourneyFileRoot;
  /** The name the JourneyFile would have had. */
  readonly fileName: string;
  /** The value of `JP_Status` or `SP_Status`. */
  readonly status: string;
}

/** Why a SourceFile yields nothing. */
export type SourceFileSkipReason =
  | { readonly kind: 'notWellFormed' }
  | { readonly kind: 'unsupportedRoot'; readonly root: string }
  | { readonly kind: 'noJourneyFiles' }
  /** A reply whose `G2B_MessageResponse` has `result="ERROR"`, with the `errorCode` of its first `G2B_Error`. */
  | { readonly kind: 'errorReply'; readonly code?: string };

/** What import makes of one SourceFile. */
export type SourceFileImport =
  | {
      readonly kind: 'yielded';
      /** The root element of the SourceFile. */
      readonly root: string;
      /** In document order. */
      readonly journeyFiles: readonly JourneyFile[];
      /** In document order. */
      readonly skippedFiles: readonly SkippedFile[];
      /** The names of the elements of a reply that import dropped, each once, in document order. */
      readonly dropped: readonly string[];
      /** The SFERA version that a message states. */
      readonly sferaVersion?: string;
    }
  | {
      readonly kind: 'skipped';
      /** The root element of the SourceFile, when it is well-formed. */
      readonly root?: string;
      readonly reason: SourceFileSkipReason;
      /** The SFERA version that a message states. */
      readonly sferaVersion?: string;
    };

/** An element of a SourceFile as the engine reads it. */
export interface SourceElement {
  /** The local name, without a prefix. */
  readonly name: string;
  /** The namespace URI, or the empty string for an element in no namespace. */
  readonly namespace: string;
  /** The attributes in no namespace, by name. */
  readonly attributes: Readonly<Record<string, string>>;
}

/** An element of a message that import can lift into its own JourneyFile. */
export interface PayloadElement extends SourceElement {
  /** The element as a standalone UTF-8 document, with the namespace declarations in scope on it. */
  readonly content: Uint8Array;
  /** The `teltsi_OperationalTrainNumber` of a JourneyProfile, if it has one. */
  readonly trainNumber?: string;
}

/** What the engine reads from the bytes of one SourceFile. */
export type SourceFileParts =
  | { readonly wellFormed: false }
  | {
      readonly wellFormed: true;
      readonly root: SourceElement;
      /** The `SFERA_version` of the message header. */
      readonly sferaVersion?: string;
      /**
       * Each child of the `G2B_ReplyPayload` of a reply, or the `G2B_EventPayload` of an event
       * message, in document order. Empty for any other root.
       */
      readonly payload: readonly PayloadElement[];
      /** The `G2B_MessageResponse` of a reply. */
      readonly messageResponse?: { readonly result?: string; readonly errorCode?: string };
    };

/** The children of a reply's `G2B_ReplyPayload` that import lifts. Every other child is dropped. */
const LIFTED_FROM_REPLY: readonly string[] = [
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
  'RelatedTrainInformation',
];

/** The statuses that keep a JourneyFile out of the Journey file set, by its root. */
const SKIPPED_STATUSES: Partial<
  Record<JourneyFileRoot, { readonly attribute: string; readonly values: readonly string[] }>
> = {
  JourneyProfile: { attribute: 'JP_Status', values: ['Invalid', 'Unavailable'] },
  SegmentProfile: { attribute: 'SP_Status', values: ['Invalid'] },
};

/** The status that keeps the JourneyFile out of the Journey file set, if it has one. */
function skippedStatus(root: JourneyFileRoot, element: SourceElement): string | undefined {
  const rule = SKIPPED_STATUSES[root];
  const status = rule && element.attributes[rule.attribute];
  return status !== undefined && rule?.values.includes(status) ? status : undefined;
}

/** An element of a message whose root is a JourneyFile root, so import can lift it. */
type LiftedElement = PayloadElement & { readonly name: JourneyFileRoot };

/** A JourneyFile before the status filter. */
interface Candidate {
  readonly root: JourneyFileRoot;
  readonly fileName: string;
  readonly content: Uint8Array;
  readonly status?: string;
}

/**
 * Turns what the engine read from a SourceFile into what import makes of it. A BareSourceFile
 * yields itself. A reply yields its JourneyProfiles, SegmentProfiles, TrainCharacteristics and
 * RelatedTrainInformations, and an event message its event payload. The status filter then keeps
 * Invalid and Unavailable JourneyFiles out.
 */
export function importParts(
  { fileName, content }: SourceFile,
  parts: SourceFileParts,
): SourceFileImport {
  if (!parts.wellFormed) {
    return { kind: 'skipped', reason: { kind: 'notWellFormed' } };
  }
  const { root, sferaVersion } = parts;
  const stated = sferaVersion === undefined ? {} : { sferaVersion };
  if (!isAcceptedRoot(root.name, root.namespace)) {
    return {
      kind: 'skipped',
      root: root.name,
      reason: { kind: 'unsupportedRoot', root: root.name },
      ...stated,
    };
  }
  if (isJourneyFileRoot(root.name, root.namespace)) {
    return yielded(root.name, [
      { root: root.name, fileName, content, status: skippedStatus(root.name, root) },
    ]);
  }
  if (parts.messageResponse?.result === 'ERROR') {
    const code = parts.messageResponse.errorCode;
    return {
      kind: 'skipped',
      root: root.name,
      reason: { kind: 'errorReply', ...(code === undefined ? {} : { code }) },
      ...stated,
    };
  }
  const lifted = parts.payload.filter(
    (element): element is LiftedElement =>
      isJourneyFileRoot(element.name, element.namespace) &&
      (root.name === 'SFERA_G2B_EventMessage' || LIFTED_FROM_REPLY.includes(element.name)),
  );
  const liftedSet: ReadonlySet<PayloadElement> = new Set(lifted);
  const dropped = parts.payload.filter((element) => !liftedSet.has(element));
  const candidates = liftedNames(fileName, lifted).map(({ element, name }): Candidate => {
    const elementRoot = element.name;
    return {
      root: elementRoot,
      fileName: name,
      content: element.content,
      status: skippedStatus(elementRoot, element),
    };
  });
  const result = yielded(
    root.name,
    candidates,
    [...new Set(dropped.map(({ name }) => name))],
    sferaVersion,
  );
  if (result.journeyFiles.length === 0 && result.skippedFiles.length === 0) {
    return { kind: 'skipped', root: root.name, reason: { kind: 'noJourneyFiles' }, ...stated };
  }
  return result;
}

function yielded(
  root: string,
  candidates: readonly Candidate[],
  dropped: readonly string[] = [],
  sferaVersion?: string,
): Extract<SourceFileImport, { kind: 'yielded' }> {
  return {
    kind: 'yielded',
    root,
    journeyFiles: candidates.flatMap(({ root, fileName, content, status }) =>
      status === undefined ? [{ root, fileName, content }] : [],
    ),
    skippedFiles: candidates.flatMap(({ root, fileName, status }) =>
      status === undefined ? [] : [{ root, fileName, status }],
    ),
    dropped,
    ...(sferaVersion === undefined ? {} : { sferaVersion }),
  };
}

/** The id and version attributes that name a lifted SegmentProfile or TrainCharacteristics. */
const IDENTIFICATION_PREFIXES: Partial<Record<string, string>> = {
  SegmentProfile: 'SP',
  TrainCharacteristics: 'TC',
};

/**
 * The file name of each lifted element. A SegmentProfile or a TrainCharacteristics is named
 * `<root>_<id>_v<major>.<minor>.xml`, and a JourneyProfile `JourneyProfile_<train number>_v<JP_Version>.xml`.
 * A version that is missing is left out of the name. A SegmentProfile or TrainCharacteristics
 * without its id or major version is named `<root>_<SourceFile name>`. Every other element takes
 * the SourceFile's name, with `_<n>` before the extension when the message yields more than one
 * such element.
 */
function liftedNames(
  sourceFileName: string,
  elements: readonly LiftedElement[],
): { readonly element: LiftedElement; readonly name: string }[] {
  const { base, extension } = splitExtension(sourceFileName);
  const names = elements.map((element) => nameFromContent(element, sourceFileName));
  const fromSource = names.filter((name) => name === undefined).length;
  let position = 0;
  return elements.map((element, index) => {
    const name = names[index];
    if (name !== undefined) {
      return { element, name };
    }
    position += 1;
    return {
      element,
      name: fromSource > 1 ? `${base}_${position}${extension}` : sourceFileName,
    };
  });
}

/**
 * The name of a lifted JourneyFile from its own content, or undefined to name it after its
 * SourceFile.
 */
function nameFromContent(element: PayloadElement, sourceFileName: string): string | undefined {
  const { name, attributes } = element;
  if (name === 'JourneyProfile') {
    if (element.trainNumber === undefined) {
      return undefined;
    }
    return fileName([name, element.trainNumber], attributes['JP_Version']);
  }
  const prefix = IDENTIFICATION_PREFIXES[name];
  if (prefix === undefined) {
    return undefined;
  }
  const id = attributes[`${prefix}_ID`];
  const major = attributes[`${prefix}_VersionMajor`];
  if (id === undefined || major === undefined) {
    return safe(`${name}_${sourceFileName}`);
  }
  const minor = attributes[`${prefix}_VersionMinor`];
  return fileName([name, id], minor === undefined ? major : `${major}.${minor}`);
}

function fileName(parts: readonly string[], version: string | undefined): string {
  return safe([...parts, ...(version === undefined ? [] : [`v${version}`])].join('_')) + '.xml';
}

/** Replaces the characters that a file name or a zip entry cannot hold. */
function safe(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_');
}

function splitExtension(fileName: string): { base: string; extension: string } {
  const dot = fileName.lastIndexOf('.');
  return dot > 0
    ? { base: fileName.slice(0, dot), extension: fileName.slice(dot) }
    : { base: fileName, extension: '' };
}
