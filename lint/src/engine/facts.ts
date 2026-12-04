import { XmlElement, type XmlDocument } from 'libxml2-wasm';
import type { DocumentFacts, ProfileIdentification } from '../model';
import { elementPath } from './element-path';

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
    journeyProfiles: xml.root.find('//JourneyProfile').length,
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
