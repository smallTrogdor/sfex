// PROTOTYPE (prototype/xml-projection): import and export of bare SFERA profiles.

export type ProfileKind = 'JourneyProfile' | 'SegmentProfile' | 'TrainCharacteristics';

const PROFILE_KINDS: readonly string[] = [
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
] satisfies ProfileKind[];

/** One imported file. The DOM document is the state; nothing else is kept. */
export interface SferaDocument {
  readonly fileName: string;
  readonly kind: ProfileKind;
  readonly xml: Document;
}

export type ParseResult =
  | { readonly ok: true; readonly document: SferaDocument }
  | { readonly ok: false; readonly notice: string };

export function parseSferaFile(fileName: string, text: string): ParseResult {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.getElementsByTagName('parsererror').length > 0) {
    return { ok: false, notice: `${fileName} is not well-formed XML and was skipped.` };
  }
  const root = xml.documentElement.localName;
  if (!PROFILE_KINDS.includes(root)) {
    return {
      ok: false,
      notice: `${fileName} has root ${root}. Only bare JourneyProfile, SegmentProfile and TrainCharacteristics files are imported for now.`,
    };
  }
  return { ok: true, document: { fileName, kind: root as ProfileKind, xml } };
}

export function serializeSferaDocument(document: SferaDocument): string {
  // The serializer drops the line break after the declaration, so write the declaration ourselves.
  const body = new XMLSerializer()
    .serializeToString(document.xml)
    .replace(/^<\?xml[^>]*\?>\s*/, '');
  return `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`;
}

/** Each edit works on copies, so earlier snapshots never change. */
export function cloneDocuments(documents: readonly SferaDocument[]): SferaDocument[] {
  return documents.map((document) => ({
    ...document,
    xml: document.xml.cloneNode(true) as Document,
  }));
}
