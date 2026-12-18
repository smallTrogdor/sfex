import type { JourneyFileRoot } from '../domain';

/** One JourneyFile of the Journey file set. The DOM document is the state. */
export interface JourneyFile {
  /** Unique in the Journey file set, so it is the key of the file. */
  readonly fileName: string;
  /** The name lint gave the file. It differs from `fileName` after a rename on a name clash. */
  readonly uploadedName: string;
  readonly root: JourneyFileRoot;
  readonly xml: Document;
  /** The XML declaration as uploaded. The DOM does not keep it. */
  readonly declaration?: string;
}

const XHTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

/**
 * Parses a JourneyFile that lint yielded into a DOM document. Lint has already checked that it
 * is well-formed, so this gives undefined only when the browser disagrees.
 */
export function parseJourneyFile(
  fileName: string,
  root: JourneyFileRoot,
  content: Uint8Array,
): JourneyFile | undefined {
  // Like File.text(), the decoder reads UTF-8 and drops any byte order mark.
  const text = new TextDecoder().decode(content);
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  // Browsers report a parse error as an XHTML parsererror element inside the result.
  if (xml.getElementsByTagNameNS(XHTML_NAMESPACE, 'parsererror').length > 0) {
    return undefined;
  }
  const declaration = /^(<\?xml[^?]*\?>)/.exec(text)?.[1];
  return { fileName, uploadedName: fileName, root, xml, declaration };
}

export function writeSferaFile({ xml, declaration }: JourneyFile): string {
  const serializer = new XMLSerializer();
  // The DOM drops the line breaks between the top-level nodes, so write one after each.
  const nodes = Array.from(xml.childNodes, (node) => serializer.serializeToString(node));
  return [...(declaration ? [declaration] : []), ...nodes].join('\n') + '\n';
}
