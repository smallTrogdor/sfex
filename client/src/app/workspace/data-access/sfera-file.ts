export type ProfileRoot = 'JourneyProfile' | 'SegmentProfile' | 'TrainCharacteristics';

const PROFILE_ROOTS: readonly string[] = [
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
] satisfies ProfileRoot[];

/** One uploaded file. The DOM document is the state. */
export interface SferaDocument {
  readonly fileName: string;
  readonly root: ProfileRoot;
  readonly xml: Document;
  /** The XML declaration as uploaded. The DOM does not keep it. */
  readonly declaration?: string;
}

/** A file the editor cannot hold as a document. */
export type SkippedFile =
  | { readonly fileName: string; readonly reason: 'notWellFormed' }
  | { readonly fileName: string; readonly reason: 'unsupportedRoot'; readonly root: string };

export type ReadResult =
  | { readonly ok: true; readonly document: SferaDocument }
  | { readonly ok: false; readonly skipped: SkippedFile };

const XHTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

export function readSferaFile(fileName: string, text: string): ReadResult {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  // Browsers report a parse error as an XHTML parsererror element inside the result.
  if (xml.getElementsByTagNameNS(XHTML_NAMESPACE, 'parsererror').length > 0) {
    return { ok: false, skipped: { fileName, reason: 'notWellFormed' } };
  }
  const root = xml.documentElement.localName;
  if (!PROFILE_ROOTS.includes(root)) {
    return { ok: false, skipped: { fileName, reason: 'unsupportedRoot', root } };
  }
  const declaration = /^(<\?xml[^?]*\?>)/.exec(text)?.[1];
  return { ok: true, document: { fileName, root: root as ProfileRoot, xml, declaration } };
}

export function writeSferaFile({ xml, declaration }: SferaDocument): string {
  const serializer = new XMLSerializer();
  // The DOM drops the line breaks between the top-level nodes, so write one after each.
  const nodes = Array.from(xml.childNodes, (node) => serializer.serializeToString(node));
  return [...(declaration ? [declaration] : []), ...nodes].join('\n') + '\n';
}
