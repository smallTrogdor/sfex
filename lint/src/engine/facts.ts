import { XmlElement, type XmlDocument } from 'libxml2-wasm';
import type { DocumentFacts, ProfileIdentification } from '../model';

/**
 * Returns the name of the step for an element in a path that the engine writes. The engine names
 * an element with a namespace and no prefix `*`, because a path cannot name it otherwise.
 */
function stepName(element: XmlElement): string {
  if (element.namespaceUri === '') {
    return element.name;
  }
  return element.prefix === '' ? '*' : `${element.prefix}:${element.name}`;
}

/**
 * Returns the path of an element in the form that the engine writes in a schema finding. A step
 * has an index when the element has a sibling that the step name also fits. A `*` step fits every
 * sibling element. The root has no index, because it is the only element at the top of the
 * document. Its siblings can be a document type declaration, which `libxml2-wasm` cannot walk past.
 */
export function elementPath(element: XmlElement): string {
  let path = '';
  for (let current: XmlElement | null = element; current !== null; current = current.parent) {
    path = `/${stepName(current)}${current.parent === null ? '' : siblingIndex(current)}${path}`;
  }
  return path;
}

/**
 * Returns the index of an element below its parent, such as `[2]`, or the empty string when no
 * sibling fits its step name.
 */
function siblingIndex(element: XmlElement): string {
  const name = stepName(element);
  const fits = (sibling: unknown): boolean =>
    sibling instanceof XmlElement && (name === '*' || stepName(sibling) === name);
  let index = 1;
  for (let sibling = element.prev; sibling !== null; sibling = sibling.prev) {
    index += fits(sibling) ? 1 : 0;
  }
  let hasSibling = index > 1;
  for (let sibling = element.next; sibling !== null && !hasSibling; sibling = sibling.next) {
    hasSibling = fits(sibling);
  }
  return hasSibling ? `[${index}]` : '';
}

/**
 * Returns the identification of each element that the XPath finds, in document order. Skips an
 * element without the id or the major version, because schema validation reports it.
 */
function identifications(
  xml: XmlDocument,
  xpath: string,
  prefix: 'SP' | 'TC',
): ProfileIdentification[] {
  return xml.root.find(xpath).flatMap((node) => {
    if (!(node instanceof XmlElement)) {
      return [];
    }
    const id = node.attr(`${prefix}_ID`)?.value;
    const versionMajor = node.attr(`${prefix}_VersionMajor`)?.value;
    const versionMinor = node.attr(`${prefix}_VersionMinor`)?.value;
    if (id === undefined || versionMajor === undefined) {
      return [];
    }
    return [
      {
        id,
        versionMajor,
        ...(versionMinor === undefined ? {} : { versionMinor }),
        line: node.line,
        path: elementPath(node),
      },
    ];
  });
}

/**
 * Extracts the facts that the domain rules need from one parsed document. The XPaths name
 * elements without a namespace, as the SFERA XSD declares them. The lines are the engine's lines,
 * which the caller corrects past line 65 535.
 */
export function extractFacts(xml: XmlDocument): DocumentFacts {
  return {
    segmentProfiles: identifications(xml, '//SegmentProfile', 'SP'),
    segmentProfileReferences: identifications(
      xml,
      '//JourneyProfile//SegmentProfileReference',
      'SP',
    ),
    trainCharacteristics: identifications(xml, '//TrainCharacteristics', 'TC'),
    trainCharacteristicsRefs: identifications(xml, '//TrainCharacteristicsRef', 'TC'),
  };
}
