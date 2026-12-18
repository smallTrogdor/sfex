import { XmlElement, type XmlDocument } from 'libxml2-wasm';
import type {
  DocumentFacts,
  Identification,
  SegmentProfile,
  SegmentProfileReference,
  Signal,
  TimingPoint,
  TimingPointConstraints,
} from '../model';
import { elementPath } from './element-path';

/** Returns the elements that the XPath finds from the element, in document order. */
function elements(from: XmlElement, xpath: string): XmlElement[] {
  return from.find(xpath).filter((node) => node instanceof XmlElement);
}

/**
 * Returns the identification of an element, or nothing for an element without the id or the major
 * version, because schema validation reports it.
 */
function identification(element: XmlElement, prefix: 'SP' | 'TC'): Identification | undefined {
  const id = element.attr(`${prefix}_ID`)?.value;
  const versionMajor = element.attr(`${prefix}_VersionMajor`)?.value;
  const versionMinor = element.attr(`${prefix}_VersionMinor`)?.value;
  if (id === undefined || versionMajor === undefined) {
    return undefined;
  }
  return {
    id,
    versionMajor,
    ...(versionMinor === undefined ? {} : { versionMinor }),
    line: element.line,
    path: elementPath(element),
  };
}

/** Returns the identification of each element that the XPath finds, in document order. */
function identifications(xml: XmlDocument, xpath: string, prefix: 'SP' | 'TC'): Identification[] {
  return elements(xml.root, xpath).flatMap((element) => identification(element, prefix) ?? []);
}

/**
 * Returns the children of the element that have the name and no namespace, in document order,
 * each with the path that `elementPath` gives it. It numbers the children in one pass.
 * `elementPath` walks the siblings of every element, which takes too long for the tens of
 * thousands of points that one SegmentProfile can hold.
 */
function childrenWithPaths(
  parent: XmlElement,
  name: string,
): { readonly element: XmlElement; readonly path: string }[] {
  const parentPath = elementPath(parent);
  const children = elements(parent, name);
  return children.map((element, index) => ({
    element,
    path: `${parentPath}/${name}${children.length > 1 ? `[${index + 1}]` : ''}`,
  }));
}

/** Returns the children with the name in every `SP_Points` of a SegmentProfile. */
function points(
  segmentProfile: XmlElement,
  name: string,
): { readonly element: XmlElement; readonly path: string }[] {
  return elements(segmentProfile, 'SP_Points').flatMap((spPoints) =>
    childrenWithPaths(spPoints, name),
  );
}

/** Returns the TimingPoints of a SegmentProfile. Skips a TimingPoint without `TP_ID`. */
function timingPoints(segmentProfile: XmlElement): TimingPoint[] {
  return points(segmentProfile, 'TimingPoint').flatMap(({ element, path }) => {
    const id = element.attr('TP_ID')?.value;
    return id === undefined ? [] : [{ id, line: element.line, path }];
  });
}

/**
 * Returns the Signals of a SegmentProfile. Skips a Signal whose `Signal_ID` is missing or has no
 * `signal_ID_Physical`.
 */
function signals(segmentProfile: XmlElement): Signal[] {
  return points(segmentProfile, 'Signal').flatMap(({ element, path }) => {
    const physicalId = elements(element, 'Signal_ID')[0]?.attr('signal_ID_Physical')?.value;
    return physicalId === undefined ? [] : [{ physicalId, line: element.line, path }];
  });
}

/**
 * Returns the TimingPointConstraints of a SegmentProfileReference that name their TimingPoint by
 * `TP_ID`. Skips a constraint on a TimingPointZone, and one without `TP_ID`.
 */
function timingPointConstraints(segmentProfileReference: XmlElement): TimingPointConstraints[] {
  return childrenWithPaths(segmentProfileReference, 'TimingPointConstraints').flatMap(
    ({ element, path }) => {
      const timingPointId = elements(element, 'TimingPointReference/TP_ID_Reference')[0]?.attr(
        'TP_ID',
      )?.value;
      return timingPointId === undefined ? [] : [{ timingPointId, line: element.line, path }];
    },
  );
}

/** Returns each SegmentProfile of the document with its TimingPoints and Signals. */
function segmentProfiles(xml: XmlDocument): SegmentProfile[] {
  return elements(xml.root, '//SegmentProfile').flatMap((element) => {
    const segmentProfileIdentification = identification(element, 'SP');
    return segmentProfileIdentification === undefined
      ? []
      : [
          {
            ...segmentProfileIdentification,
            timingPoints: timingPoints(element),
            signals: signals(element),
          },
        ];
  });
}

/** Returns each SegmentProfileReference inside a JourneyProfile with its TimingPointConstraints. */
function segmentProfileReferences(xml: XmlDocument): SegmentProfileReference[] {
  return elements(xml.root, '//JourneyProfile//SegmentProfileReference').flatMap((element) => {
    const reference = identification(element, 'SP');
    return reference === undefined
      ? []
      : [{ ...reference, timingPointConstraints: timingPointConstraints(element) }];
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
    segmentProfiles: segmentProfiles(xml),
    segmentProfileReferences: segmentProfileReferences(xml),
    trainCharacteristics: identifications(xml, '//TrainCharacteristics', 'TC'),
    trainCharacteristicsRefs: identifications(xml, '//TrainCharacteristicsRef', 'TC'),
  };
}
