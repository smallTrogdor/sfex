import { isProfileRoot, type ProfileRoot, type SkipReason } from '../domain';

/** One uploaded file. The DOM document is the state. */
export interface JourneyFile {
  readonly fileName: string;
  readonly root: ProfileRoot;
  readonly xml: Document;
  /** The XML declaration as uploaded. The DOM does not keep it. */
  readonly declaration?: string;
}

/** A file the editor cannot hold as a document. */
export interface SkippedSourceFile {
  readonly fileName: string;
  /** The root element, when the file is well-formed. */
  readonly root?: string;
  /** The SFERA version in the file's MessageHeader. Only a message has one. */
  readonly sferaVersion?: string;
  readonly reason: SkipReason;
}

export type ReadResult =
  | { readonly ok: true; readonly document: JourneyFile }
  | { readonly ok: false; readonly skipped: SkippedSourceFile };

const XHTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

export function readSferaFile(fileName: string, text: string): ReadResult {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  // Browsers report a parse error as an XHTML parsererror element inside the result.
  if (xml.getElementsByTagNameNS(XHTML_NAMESPACE, 'parsererror').length > 0) {
    return { ok: false, skipped: { fileName, reason: { kind: 'notWellFormed' } } };
  }
  const root = xml.documentElement.localName;
  if (!isProfileRoot(root)) {
    // Not firstChild from sfera-xml-lookup, which would close an import cycle through journey-files.
    const sferaVersion = Array.from(xml.documentElement.children)
      .find((child) => child.localName === 'MessageHeader')
      ?.getAttribute('SFERA_version');
    return {
      ok: false,
      skipped: {
        fileName,
        root,
        ...(sferaVersion ? { sferaVersion } : {}),
        reason: { kind: 'unsupportedRoot', root },
      },
    };
  }
  // File.text() has already dropped any byte order mark.
  const declaration = /^(<\?xml[^?]*\?>)/.exec(text)?.[1];
  return { ok: true, document: { fileName, root, xml, declaration } };
}

export function writeSferaFile({ xml, declaration }: JourneyFile): string {
  const serializer = new XMLSerializer();
  // The DOM drops the line breaks between the top-level nodes, so write one after each.
  const nodes = Array.from(xml.childNodes, (node) => serializer.serializeToString(node));
  return [...(declaration ? [declaration] : []), ...nodes].join('\n') + '\n';
}
