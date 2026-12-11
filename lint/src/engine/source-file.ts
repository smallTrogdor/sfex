import { XmlDocument, XmlElement, XmlParseError } from 'libxml2-wasm';
import type { PayloadElement, SourceElement, SourceFileParts } from '../model';

/** The attributes in no namespace of an element, by name. */
function attributes(element: XmlElement): Record<string, string> {
  return Object.fromEntries(
    element.attrs
      .filter((attribute) => attribute.namespaceUri === '')
      .map((attribute) => [attribute.name, attribute.value]),
  );
}

function sourceElement(element: XmlElement): SourceElement {
  return {
    name: element.name,
    namespace: element.namespaceUri,
    attributes: attributes(element),
  };
}

/** The element children of an element in no namespace with this name, in document order. */
function children(element: XmlElement | undefined, name?: string): XmlElement[] {
  const found: XmlElement[] = [];
  for (let child = element?.firstChild; child; child = child.next) {
    if (
      child instanceof XmlElement &&
      (name === undefined || (child.name === name && child.namespaceUri === ''))
    ) {
      found.push(child);
    }
  }
  return found;
}

/** The XML declaration and the line breaks around the element, as ASCII bytes. */
function ascii(text: string): number[] {
  return Array.from(text, (character) => character.charCodeAt(0));
}

const DECLARATION = ascii('<?xml version="1.0" encoding="UTF-8"?>\n');

/**
 * Writes an element as a standalone UTF-8 document. The declarations of the namespaces that the
 * element inherits from its ancestors join its own declarations, so it means the same on its own.
 * This changes the parsed document, which the caller releases right after.
 */
function standalone(element: XmlElement): Uint8Array {
  const own = element.nsDeclarations;
  for (const [prefix, uri] of Object.entries(element.namespaces)) {
    if (prefix !== 'xml' && !(prefix in own)) {
      element.addNsDeclaration(uri, prefix === '' ? undefined : prefix);
    }
  }
  const bytes = [...DECLARATION];
  element.save(
    {
      write: (buffer) => {
        bytes.push(...buffer);
        return buffer.length;
      },
      close: () => true,
    },
    { encoding: 'UTF-8' },
  );
  bytes.push(...ascii('\n'));
  return new Uint8Array(bytes);
}

function payloadElement(element: XmlElement): PayloadElement {
  const trainNumber =
    element.name === 'JourneyProfile'
      ? children(
          children(children(element, 'TrainIdentification')[0], 'OTN_ID')[0],
          'teltsi_OperationalTrainNumber',
        )[0]?.content.trim()
      : undefined;
  return {
    ...sourceElement(element),
    content: standalone(element),
    ...(trainNumber ? { trainNumber } : {}),
  };
}

/**
 * Reads what import needs from the bytes of one Source file: its root, the SFERA version in its
 * message header, and the payload of a ground-to-board reply or event message. Releases the
 * engine's memory for the document, also when the engine throws.
 *
 * Throws any error from the engine that is not a parse error.
 */
export function readSourceFile(content: Uint8Array): SourceFileParts {
  let xml: XmlDocument;
  try {
    xml = XmlDocument.fromBuffer(content);
  } catch (error) {
    if (!(error instanceof XmlParseError)) {
      throw error;
    }
    return { wellFormed: false };
  }
  try {
    const root = xml.root;
    const inNoNamespace = root.namespaceUri === '';
    const header = inNoNamespace ? children(root, 'MessageHeader')[0] : undefined;
    const sferaVersion = header?.attr('SFERA_version')?.value;
    const replyPayload =
      inNoNamespace && root.name === 'SFERA_G2B_ReplyMessage'
        ? children(root, 'G2B_ReplyPayload')[0]
        : undefined;
    const payload =
      inNoNamespace && root.name === 'SFERA_G2B_EventMessage'
        ? children(root, 'G2B_EventPayload')
        : children(replyPayload);
    const response = children(replyPayload, 'G2B_MessageResponse')[0];
    const errorCode = children(response, 'G2B_Error')[0]?.attr('errorCode')?.value;
    const result = response?.attr('result')?.value;
    return {
      wellFormed: true,
      root: sourceElement(root),
      ...(sferaVersion === undefined ? {} : { sferaVersion }),
      payload: payload.map(payloadElement),
      ...(response === undefined
        ? {}
        : {
            messageResponse: {
              ...(result === undefined ? {} : { result }),
              ...(errorCode === undefined ? {} : { errorCode }),
            },
          }),
    };
  } finally {
    xml.dispose();
  }
}
