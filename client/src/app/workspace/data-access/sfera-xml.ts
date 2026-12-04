// SFERA XML adapter.
//
// SFERA ships SegmentProfile, TrainCharacteristics, and JourneyProfile as
// independent root-element XML messages (SFERA_v3.00.xsd). This adapter parses
// each root into the editor's domain and serialises it back, round-tripping
// any element/attribute the editor does not yet model through an opaque
// payload attached to the domain entity.
//
// The implementation uses the browser's DOMParser/XMLSerializer. Pure business
// validation lives in `domain`; schema validation is the lint runner's job.

import {
  type JourneyProfile,
  type OpaqueXmlElement,
  type OpaqueXmlNode,
  type SegmentProfile,
  type SegmentProfileReference,
  type TrainCharacteristics,
  type TrainCharacteristicsRef,
} from '../domain';

export class SferaXmlParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SferaXmlParseError';
  }
}

const SEGMENT_PROFILE_ATTRS = new Set([
  'SP_ID',
  'SP_VersionMajor',
  'SP_VersionMinor',
  'SP_Name',
  'SP_Length',
  'datePublished',
]);

const SEGMENT_PROFILE_REFERENCE_ATTRS = new Set([
  'SP_ID',
  'SP_VersionMajor',
  'SP_VersionMinor',
  'SP_Direction',
]);

const TRAIN_CHARACTERISTICS_ATTRS = new Set([
  'TC_ID',
  'TC_VersionMajor',
  'TC_VersionMinor',
  'datePublished',
]);

const TRAIN_CHARACTERISTICS_REF_ATTRS = new Set([
  'TC_ID',
  'TC_VersionMajor',
  'TC_VersionMinor',
  'location',
  'trainLength',
  'trainWeight',
  'trainMaxSpeed',
]);

const JOURNEY_PROFILE_ATTRS = new Set(['JP_Status', 'JP_Version']);

const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>\n';

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

export function parseSegmentProfile(xml: string): SegmentProfile {
  const root = parseRootElement(xml, 'SegmentProfile');
  return toSegmentProfile(root);
}

export function parseTrainCharacteristics(xml: string): TrainCharacteristics {
  const root = parseRootElement(xml, 'TrainCharacteristics');
  return toTrainCharacteristics(root);
}

export function parseJourneyProfile(xml: string): JourneyProfile {
  const root = parseRootElement(xml, 'JourneyProfile');
  return toJourneyProfile(root);
}

/** Classify a parsed SFERA root element so the import pipeline can route it. */
export function classifySferaXml(
  xml: string,
): 'SegmentProfile' | 'TrainCharacteristics' | 'JourneyProfile' {
  const document = parseDocument(xml);
  const root = document.documentElement;
  if (!root) throw new SferaXmlParseError('Empty XML document.');
  if (
    root.localName === 'SegmentProfile' ||
    root.localName === 'TrainCharacteristics' ||
    root.localName === 'JourneyProfile'
  ) {
    return root.localName;
  }
  throw new SferaXmlParseError(`Unknown SFERA root element: ${root.localName}.`);
}

function parseRootElement(xml: string, expected: string): Element {
  const document = parseDocument(xml);
  const root = document.documentElement;
  if (!root) throw new SferaXmlParseError('Empty XML document.');
  if (root.localName !== expected) {
    throw new SferaXmlParseError(`Expected <${expected}> root element, got <${root.localName}>.`);
  }
  return root;
}

function parseDocument(xml: string): Document {
  const parser = new DOMParser();
  const document = parser.parseFromString(xml, 'application/xml');
  const error = document.querySelector('parsererror');
  if (error) {
    throw new SferaXmlParseError(error.textContent?.trim() ?? 'Malformed XML.');
  }
  return document;
}

function toSegmentProfile(root: Element): SegmentProfile {
  const majorVersion = attr(root, 'SP_VersionMajor');
  const minorVersion = attr(root, 'SP_VersionMinor');
  const lengthRaw = attr(root, 'SP_Length');
  return {
    id: attr(root, 'SP_ID'),
    majorVersion,
    minorVersion,
    name: attr(root, 'SP_Name'),
    lengthMeters: lengthRaw === undefined ? undefined : Number(lengthRaw),
    datePublished: attr(root, 'datePublished'),
    opaqueAttributes: opaqueAttributes(root, SEGMENT_PROFILE_ATTRS),
    opaqueChildren: readOpaqueChildren(root),
  };
}

function toTrainCharacteristics(root: Element): TrainCharacteristics {
  return {
    id: attr(root, 'TC_ID'),
    majorVersion: attr(root, 'TC_VersionMajor'),
    minorVersion: attr(root, 'TC_VersionMinor'),
    datePublished: attr(root, 'datePublished'),
    opaqueAttributes: opaqueAttributes(root, TRAIN_CHARACTERISTICS_ATTRS),
    opaqueChildren: readOpaqueChildren(root),
  };
}

function toJourneyProfile(root: Element): JourneyProfile {
  const segmentProfileReferences: SegmentProfileReference[] = [];
  let trainIdentification: OpaqueXmlElement | undefined;
  const opaqueChildren: OpaqueXmlNode[] = [];
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === node.ELEMENT_NODE) {
      const element = node as Element;
      if (element.localName === 'SegmentProfileReference') {
        segmentProfileReferences.push(toSegmentProfileReference(element));
      } else if (element.localName === 'TrainIdentification') {
        trainIdentification = toOpaqueElement(element);
      } else {
        opaqueChildren.push(toOpaqueElement(element));
      }
    } else if (node.nodeType === node.TEXT_NODE) {
      const value = (node as Text).data;
      if (value.trim().length > 0) opaqueChildren.push({ kind: 'text', value });
    }
  }
  return {
    trainIdentification,
    status: attr(root, 'JP_Status'),
    version: attr(root, 'JP_Version'),
    segmentProfileReferences,
    opaqueAttributes: opaqueAttributes(root, JOURNEY_PROFILE_ATTRS),
    opaqueChildren,
  };
}

function toSegmentProfileReference(element: Element): SegmentProfileReference {
  const trainCharacteristicsRefs: TrainCharacteristicsRef[] = [];
  const opaqueChildren: OpaqueXmlNode[] = [];
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType === node.ELEMENT_NODE) {
      const child = node as Element;
      if (child.localName === 'TrainCharacteristicsRef') {
        trainCharacteristicsRefs.push(toTrainCharacteristicsRef(child));
      } else {
        opaqueChildren.push(toOpaqueElement(child));
      }
    } else if (node.nodeType === node.TEXT_NODE) {
      const value = (node as Text).data;
      if (value.trim().length > 0) opaqueChildren.push({ kind: 'text', value });
    }
  }
  return {
    targetId: attr(element, 'SP_ID'),
    majorVersion: attr(element, 'SP_VersionMajor'),
    minorVersion: attr(element, 'SP_VersionMinor'),
    direction: attr(element, 'SP_Direction'),
    trainCharacteristicsRefs,
    opaqueAttributes: opaqueAttributes(element, SEGMENT_PROFILE_REFERENCE_ATTRS),
    opaqueChildren,
  };
}

function toTrainCharacteristicsRef(element: Element): TrainCharacteristicsRef {
  const trainLength = attr(element, 'trainLength');
  const trainWeight = attr(element, 'trainWeight');
  const trainMaxSpeed = attr(element, 'trainMaxSpeed');
  return {
    targetId: attr(element, 'TC_ID'),
    majorVersion: attr(element, 'TC_VersionMajor'),
    minorVersion: attr(element, 'TC_VersionMinor'),
    location: attr(element, 'location'),
    trainLength: trainLength === undefined ? undefined : Number(trainLength),
    trainWeight: trainWeight === undefined ? undefined : Number(trainWeight),
    trainMaxSpeed: trainMaxSpeed === undefined ? undefined : Number(trainMaxSpeed),
    opaqueAttributes: opaqueAttributes(element, TRAIN_CHARACTERISTICS_REF_ATTRS),
    opaqueChildren: readOpaqueChildren(element),
  };
}

function attr(element: Element, name: string): string | undefined {
  return element.hasAttribute(name) ? (element.getAttribute(name) ?? undefined) : undefined;
}

function opaqueAttributes(
  element: Element,
  modelled: ReadonlySet<string>,
): readonly { readonly name: string; readonly value: string }[] | undefined {
  const extras: { name: string; value: string }[] = [];
  for (const attribute of Array.from(element.attributes)) {
    if (!modelled.has(attribute.name)) {
      extras.push({ name: attribute.name, value: attribute.value });
    }
  }
  return extras.length > 0 ? extras : undefined;
}

function readOpaqueChildren(element: Element): readonly OpaqueXmlNode[] | undefined {
  const nodes: OpaqueXmlNode[] = [];
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === child.ELEMENT_NODE) {
      nodes.push(toOpaqueElement(child as Element));
    } else if (child.nodeType === child.TEXT_NODE) {
      const value = (child as Text).data;
      if (value.trim().length > 0) nodes.push({ kind: 'text', value });
    }
  }
  return nodes.length > 0 ? nodes : undefined;
}

function toOpaqueElement(element: Element): OpaqueXmlElement {
  const attributes = Array.from(element.attributes).map((attribute) => ({
    name: attribute.name,
    value: attribute.value,
  }));
  const children: OpaqueXmlNode[] = [];
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === child.ELEMENT_NODE) {
      children.push(toOpaqueElement(child as Element));
    } else if (child.nodeType === child.TEXT_NODE) {
      const value = (child as Text).data;
      if (value.trim().length > 0) children.push({ kind: 'text', value });
    }
  }
  return { kind: 'element', name: element.tagName, attributes, children };
}

// ---------------------------------------------------------------------------
// Serialisation
// ---------------------------------------------------------------------------

export function serializeSegmentProfile(segmentProfile: SegmentProfile): string {
  const attributes = [
    ...identityAttribute('SP_ID', segmentProfile.id),
    ...identityAttribute('SP_VersionMajor', segmentProfile.majorVersion),
    ...identityAttribute('SP_VersionMinor', segmentProfile.minorVersion),
    ...identityAttribute('SP_Name', segmentProfile.name),
    ...identityAttribute(
      'SP_Length',
      segmentProfile.lengthMeters === undefined ? undefined : String(segmentProfile.lengthMeters),
    ),
    ...identityAttribute('datePublished', segmentProfile.datePublished),
    ...(segmentProfile.opaqueAttributes ?? []),
  ];
  return renderDocument({
    kind: 'element',
    name: 'SegmentProfile',
    attributes,
    children: segmentProfile.opaqueChildren ?? [],
  });
}

export function serializeTrainCharacteristics(trainCharacteristics: TrainCharacteristics): string {
  const attributes = [
    ...identityAttribute('TC_ID', trainCharacteristics.id),
    ...identityAttribute('TC_VersionMajor', trainCharacteristics.majorVersion),
    ...identityAttribute('TC_VersionMinor', trainCharacteristics.minorVersion),
    ...identityAttribute('datePublished', trainCharacteristics.datePublished),
    ...(trainCharacteristics.opaqueAttributes ?? []),
  ];
  return renderDocument({
    kind: 'element',
    name: 'TrainCharacteristics',
    attributes,
    children: trainCharacteristics.opaqueChildren ?? [],
  });
}

export function serializeJourneyProfile(journeyProfile: JourneyProfile): string {
  const children: OpaqueXmlNode[] = [];
  if (journeyProfile.trainIdentification) {
    children.push(journeyProfile.trainIdentification);
  }
  for (const reference of journeyProfile.segmentProfileReferences) {
    children.push(toSegmentProfileReferenceElement(reference));
  }
  for (const child of journeyProfile.opaqueChildren ?? []) {
    children.push(child);
  }
  const attributes = [
    ...identityAttribute('JP_Status', journeyProfile.status),
    ...identityAttribute('JP_Version', journeyProfile.version),
    ...(journeyProfile.opaqueAttributes ?? []),
  ];
  return renderDocument({
    kind: 'element',
    name: 'JourneyProfile',
    attributes,
    children,
  });
}

function toSegmentProfileReferenceElement(reference: SegmentProfileReference): OpaqueXmlElement {
  const attributes = [
    ...identityAttribute('SP_ID', reference.targetId),
    ...identityAttribute('SP_VersionMajor', reference.majorVersion),
    ...identityAttribute('SP_VersionMinor', reference.minorVersion),
    ...identityAttribute('SP_Direction', reference.direction),
    ...(reference.opaqueAttributes ?? []),
  ];
  const children: OpaqueXmlNode[] = [];
  for (const ref of reference.trainCharacteristicsRefs) {
    children.push(toTrainCharacteristicsRefElement(ref));
  }
  for (const child of reference.opaqueChildren ?? []) {
    children.push(child);
  }
  const sequence = [
    'SP_Zone',
    'TimingPointConstraints',
    'TemporaryConstraints',
    'TemporarySignalConstraints',
    'TrainCharacteristicsRef',
    'ChangeReason',
    'JP_ContextInformation',
  ];
  children.sort((a, b) => {
    const rank = (node: OpaqueXmlNode) =>
      node.kind === 'element'
        ? sequence.includes(node.name)
          ? sequence.indexOf(node.name)
          : sequence.length
        : sequence.length;
    return rank(a) - rank(b);
  });
  return {
    kind: 'element',
    name: 'SegmentProfileReference',
    attributes,
    children,
  };
}

function toTrainCharacteristicsRefElement(ref: TrainCharacteristicsRef): OpaqueXmlElement {
  const attributes = [
    ...identityAttribute('TC_ID', ref.targetId),
    ...identityAttribute('TC_VersionMajor', ref.majorVersion),
    ...identityAttribute('TC_VersionMinor', ref.minorVersion),
    ...identityAttribute('location', ref.location),
    ...identityAttribute(
      'trainLength',
      ref.trainLength === undefined ? undefined : String(ref.trainLength),
    ),
    ...identityAttribute(
      'trainWeight',
      ref.trainWeight === undefined ? undefined : String(ref.trainWeight),
    ),
    ...identityAttribute(
      'trainMaxSpeed',
      ref.trainMaxSpeed === undefined ? undefined : String(ref.trainMaxSpeed),
    ),
    ...(ref.opaqueAttributes ?? []),
  ];
  return {
    kind: 'element',
    name: 'TrainCharacteristicsRef',
    attributes,
    children: ref.opaqueChildren ?? [],
  };
}

function identityAttribute(
  name: string,
  value: string | undefined,
): readonly { readonly name: string; readonly value: string }[] {
  if (value === undefined || value === '') return [];
  return [{ name, value }];
}

// ---------------------------------------------------------------------------
// Canonical rendering
// ---------------------------------------------------------------------------

function renderDocument(root: OpaqueXmlElement): string {
  return XML_DECLARATION + renderElement(root, 0);
}

function renderElement(element: OpaqueXmlElement, depth: number): string {
  const indent = '  '.repeat(depth);
  const attrs = element.attributes
    .map(({ name, value }) => ` ${name}="${escapeAttribute(value)}"`)
    .join('');
  if (element.children.length === 0) {
    return `${indent}<${element.name}${attrs}/>\n`;
  }
  const allText = element.children.every((child) => child.kind === 'text');
  if (allText) {
    const text = element.children
      .map((child) => (child.kind === 'text' ? escapeText(child.value) : ''))
      .join('');
    return `${indent}<${element.name}${attrs}>${text}</${element.name}>\n`;
  }
  const body = element.children
    .map((child) =>
      child.kind === 'element'
        ? renderElement(child, depth + 1)
        : `${'  '.repeat(depth + 1)}${escapeText(child.value.trim())}\n`,
    )
    .join('');
  return `${indent}<${element.name}${attrs}>\n${body}${indent}</${element.name}>\n`;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
