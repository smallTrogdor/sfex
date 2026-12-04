// SFERA NetworkSpecificParameter codec.
//
// Most DAS-Client journey classes have no direct SFERA element: they are
// encoded as `NetworkSpecificParameter` under one of three envelopes
// (`NetworkSpecificPoint`, `TAF_TAP_Location_NSP`,
// `JP_ContextInformation_NSPs`). The projector (ticket 030) and the reverse
// projector (ticket 040) both delegate to this registry so neither grows a
// hidden second schema.
//
// Codec rows live in a single array export (`nspCodecRows`) so coverage is
// readable at a glance; adding a row never changes a caller. Unknown
// `NSP_GroupName`s round-trip verbatim through the opaque-NSP fallback.

import type { CurvePointEntry, OpaqueXmlElement, OpaqueXmlNode, SpeedValue } from '../domain';

export type NspEnvelopeKind =
  'NetworkSpecificPoint' | 'TAF_TAP_Location_NSP' | 'JP_ContextInformation_NSPs';

export interface NspEncodeContext {
  /**
   * `teltsi_Company` attribute of the envelope. Fresh entries authored in
   * the fixture editor need an operator identity; round-tripped entries
   * carry theirs through the opaque fallback. Threaded as a parameter so
   * the codec never hard-codes a tenant.
   */
  teltsiCompany: string;
}

export type DecodedNsp =
  | { readonly kind: 'curvePoint'; readonly entry: Omit<CurvePointEntry, 'id'> }
  | { readonly kind: 'opaqueNsp'; readonly element: OpaqueXmlElement };

export interface NspCodecRow {
  readonly envelope: NspEnvelopeKind;
  readonly groupName: string;
  encode(entry: DecodedNsp, context: NspEncodeContext): OpaqueXmlElement | undefined;
  decode(element: OpaqueXmlElement): DecodedNsp | undefined;
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

export const nspCodecRows: readonly NspCodecRow[] = [
  curvePointCodecRow(),
  opaqueNspCodecRow('NetworkSpecificPoint'),
  opaqueNspCodecRow('TAF_TAP_Location_NSP'),
  opaqueNspCodecRow('JP_ContextInformation_NSPs'),
];

export function encodeFixtureEntry(entry: DecodedNsp, context: NspEncodeContext): OpaqueXmlElement {
  for (const row of nspCodecRows) {
    const result = row.encode(entry, context);
    if (result) return result;
  }
  throw new Error(`No NSP codec row matched entry of kind "${entry.kind}".`);
}

export function decodeNspEnvelope(element: OpaqueXmlElement): DecodedNsp {
  for (const row of nspCodecRows) {
    if (row.envelope !== element.name) continue;
    const result = row.decode(element);
    if (result) return result;
  }
  throw new Error(`No NSP codec row matched envelope element "${element.name}".`);
}

// ---------------------------------------------------------------------------
// curvePoint ↔ CurvePointEntry
// ---------------------------------------------------------------------------

function curvePointCodecRow(): NspCodecRow {
  return {
    envelope: 'NetworkSpecificPoint',
    groupName: 'curvePoint',
    encode(source, context) {
      if (source.kind !== 'curvePoint') return undefined;
      const { entry } = source;
      const parameters: OpaqueXmlElement[] = [
        networkSpecificParameter('curvePointType', entry.curvePointType),
      ];
      if (entry.curvePointType === 'begin') {
        if (entry.curveType !== undefined) {
          parameters.push(networkSpecificParameter('curveType', entry.curveType));
        }
        if (entry.speeds && entry.speeds.length > 0) {
          parameters.push(
            networkSpecificParameter(
              'xmlCurveSpeed',
              encodeXmlString(curveSpeedTree(entry.speeds)),
            ),
          );
        }
      }
      const envelope = networkSpecificPoint('curvePoint', context.teltsiCompany, parameters);
      return {
        ...envelope,
        attributes: [
          ...envelope.attributes,
          ...(entry.localPositionMeters === undefined
            ? []
            : [{ name: 'location', value: String(entry.localPositionMeters) }]),
        ],
      };
    },
    decode(element) {
      if (element.name !== 'NetworkSpecificPoint') return undefined;
      if (groupNameOf(element) !== 'curvePoint') return undefined;
      const parameters = parameterMap(element);
      const curvePointType = parameters.get('curvePointType');
      if (curvePointType !== 'begin' && curvePointType !== 'end') return undefined;
      const entry: Omit<CurvePointEntry, 'id'> = {
        kind: 'curvePoint',
        kilometre: [],
        localPositionMeters: parseLocation(element)[0],
        curvePointType,
      };
      if (curvePointType === 'begin') {
        const curveType = parameters.get('curveType');
        if (curveType !== undefined) entry.curveType = curveType;
        const xmlCurveSpeed = parameters.get('xmlCurveSpeed');
        if (xmlCurveSpeed !== undefined) {
          const speeds = parseCurveSpeedTree(decodeXmlString(xmlCurveSpeed));
          if (speeds.length > 0) entry.speeds = speeds;
        }
      }
      return { kind: 'curvePoint', entry };
    },
  };
}

function curveSpeedTree(speeds: readonly SpeedValue[]): OpaqueXmlElement {
  return {
    kind: 'element',
    name: 'curveSpeed',
    attributes: [],
    children: [
      {
        kind: 'element',
        name: 'speeds',
        attributes: [],
        children: speeds.map((speed) => ({
          kind: 'element',
          name: 'v',
          attributes: [
            ...(speed.trainSeries !== undefined
              ? [{ name: 'trainSeries', value: speed.trainSeries }]
              : []),
            ...(speed.speed !== undefined ? [{ name: 'speed', value: String(speed.speed) }] : []),
          ],
          children: [],
        })),
      },
    ],
  };
}

function parseCurveSpeedTree(root: OpaqueXmlElement): SpeedValue[] {
  if (root.name !== 'curveSpeed') return [];
  const speedsElement = root.children.find(
    (child): child is OpaqueXmlElement => child.kind === 'element' && child.name === 'speeds',
  );
  if (!speedsElement) return [];
  const values: SpeedValue[] = [];
  for (const child of speedsElement.children) {
    if (child.kind !== 'element' || child.name !== 'v') continue;
    const trainSeries = attrOf(child, 'trainSeries');
    const speedRaw = attrOf(child, 'speed');
    const value: SpeedValue = {};
    if (trainSeries !== undefined) value.trainSeries = trainSeries;
    if (speedRaw !== undefined) {
      const parsed = Number(speedRaw);
      if (!Number.isNaN(parsed)) value.speed = parsed;
    }
    values.push(value);
  }
  return values;
}

// ---------------------------------------------------------------------------
// Opaque fallback: unknown NSP_GroupName round-trips byte-safely
// ---------------------------------------------------------------------------

function opaqueNspCodecRow(envelope: NspEnvelopeKind): NspCodecRow {
  return {
    envelope,
    groupName: '*',
    encode(source) {
      if (source.kind !== 'opaqueNsp') return undefined;
      if (source.element.name !== envelope) return undefined;
      return source.element;
    },
    decode(element) {
      if (element.name !== envelope) return undefined;
      // The curvePoint row runs first; a matching NSP_GroupName is handled
      // there. Everything else is preserved verbatim here so attribute order
      // and child order survive the round-trip exactly.
      return { kind: 'opaqueNsp', element };
    },
  };
}

// ---------------------------------------------------------------------------
// XML-in-string helpers
// ---------------------------------------------------------------------------

/**
 * Serialise a subtree into a compact XML string suitable for an
 * `xml*` NetworkSpecificParameter value. Uses the same escape rules as the
 * main SFERA serialiser and no insignificant whitespace, so a decode →
 * encode cycle returns the input unchanged on well-formed trees.
 */
export function encodeXmlString(root: OpaqueXmlElement): string {
  return renderElement(root);
}

/** Parse an `xml*` NetworkSpecificParameter value into an OpaqueXml tree. */
export function decodeXmlString(value: string): OpaqueXmlElement {
  const parser = new DOMParser();
  const document = parser.parseFromString(value, 'application/xml');
  const error = document.querySelector('parsererror');
  if (error) {
    throw new Error(error.textContent?.trim() ?? 'Malformed XML in NSP parameter value.');
  }
  const root = document.documentElement;
  if (!root) throw new Error('Empty NSP parameter XML value.');
  return toOpaqueElement(root);
}

// ---------------------------------------------------------------------------
// Envelope builders and small element helpers
// ---------------------------------------------------------------------------

function networkSpecificPoint(
  groupName: string,
  teltsiCompany: string,
  parameters: readonly OpaqueXmlElement[],
): OpaqueXmlElement {
  return {
    kind: 'element',
    name: 'NetworkSpecificPoint',
    attributes: [
      { name: 'teltsi_Company', value: teltsiCompany },
      { name: 'NSP_GroupName', value: groupName },
    ],
    children: parameters,
  };
}

function networkSpecificParameter(name: string, value: string): OpaqueXmlElement {
  return {
    kind: 'element',
    name: 'NetworkSpecificParameter',
    attributes: [
      { name: 'name', value: name },
      { name: 'value', value: value },
    ],
    children: [],
  };
}

function parameterMap(envelope: OpaqueXmlElement): Map<string, string> {
  const parameters = new Map<string, string>();
  for (const child of envelope.children) {
    if (child.kind !== 'element' || child.name !== 'NetworkSpecificParameter') continue;
    const name = attrOf(child, 'name');
    const value = attrOf(child, 'value');
    if (name !== undefined && value !== undefined) parameters.set(name, value);
  }
  return parameters;
}

function attrOf(element: OpaqueXmlElement, name: string): string | undefined {
  for (const attribute of element.attributes) {
    if (attribute.name === name) return attribute.value;
  }
  return undefined;
}

/**
 * Read an NSP's `NSP_GroupName`. Real SFERA writes it as a child element with
 * text content; the fixture's own projector writes it as an attribute. Accept
 * both so round-trips through the projector keep working.
 */
export function groupNameOf(envelope: OpaqueXmlElement): string | undefined {
  const asAttribute = attrOf(envelope, 'NSP_GroupName');
  if (asAttribute !== undefined) return asAttribute;
  for (const child of envelope.children) {
    if (child.kind !== 'element' || child.name !== 'NSP_GroupName') continue;
    const text = child.children.find((grandchild) => grandchild.kind === 'text');
    if (text && text.kind === 'text') return text.value.trim();
  }
  return undefined;
}

function parseLocation(element: OpaqueXmlElement): number[] {
  const value = attrOf(element, 'location');
  if (value === undefined) return [];
  const parsed = Number(value);
  return Number.isNaN(parsed) ? [] : [parsed];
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

function renderElement(element: OpaqueXmlElement): string {
  const attrs = element.attributes
    .map(({ name, value }) => ` ${name}="${escapeAttribute(value)}"`)
    .join('');
  if (element.children.length === 0) return `<${element.name}${attrs}/>`;
  const body = element.children
    .map((child) => (child.kind === 'element' ? renderElement(child) : escapeText(child.value)))
    .join('');
  return `<${element.name}${attrs}>${body}</${element.name}>`;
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
