import type { OpaqueXmlElement } from '../domain';
import {
  decodeNspEnvelope,
  decodeXmlString,
  encodeFixtureEntry,
  encodeXmlString,
  nspCodecRows,
} from './sfera-nsp-codec';

// Curve-point NSP shape taken from the 1513_OL_ZUE reference fixture
// (SFERA_SP_1513_1_Olten.xml): a NetworkSpecificPoint with NSP_GroupName
// `curvePoint`, a curvePointType parameter, a curveType parameter, and an
// xmlCurveSpeed parameter whose value is a compact `<curveSpeed>` tree.
const CURVE_POINT_BEGIN_XML =
  '<NetworkSpecificPoint teltsi_Company="1085" NSP_GroupName="curvePoint">' +
  '<NetworkSpecificParameter name="curvePointType" value="begin"/>' +
  '<NetworkSpecificParameter name="curveType" value="Horizontal"/>' +
  '<NetworkSpecificParameter name="xmlCurveSpeed" value="&lt;curveSpeed&gt;&lt;speeds&gt;&lt;v trainSeries=&quot;A&quot; speed=&quot;120&quot;/&gt;&lt;v trainSeries=&quot;D&quot; speed=&quot;115&quot;/&gt;&lt;/speeds&gt;&lt;/curveSpeed&gt;"/>' +
  '</NetworkSpecificPoint>';

const CURVE_POINT_END_XML =
  '<NetworkSpecificPoint teltsi_Company="1085" NSP_GroupName="curvePoint">' +
  '<NetworkSpecificParameter name="curvePointType" value="end"/>' +
  '</NetworkSpecificPoint>';

// stationSpeed NSP has no codec row yet, so it round-trips through the
// opaque fallback. Attribute order must survive untouched.
const STATION_SPEED_XML =
  '<TAF_TAP_Location_NSP teltsi_Company="1085" NSP_GroupName="stationSpeed">' +
  '<NetworkSpecificParameter name="xmlStationSpeed" value="&lt;stationSpeed&gt;&lt;speeds&gt;&lt;v trainSeries=&quot;A&quot; speed=&quot;60&quot;/&gt;&lt;/speeds&gt;&lt;/stationSpeed&gt;"/>' +
  '<NetworkSpecificParameter name="newLineSpeed" value="80"/>' +
  '</TAF_TAP_Location_NSP>';

function parseXml(xml: string): OpaqueXmlElement {
  return decodeXmlString(xml);
}

describe('nspCodecRows', () => {
  it('lists every row in a single array export keyed by envelope and group name', () => {
    const summary = nspCodecRows.map((row) => `${row.envelope}:${row.groupName}`);
    expect(summary).toEqual([
      'NetworkSpecificPoint:curvePoint',
      'NetworkSpecificPoint:*',
      'TAF_TAP_Location_NSP:*',
      'JP_ContextInformation_NSPs:*',
    ]);
  });
});

describe('curvePoint codec row', () => {
  it('decodes a begin entry taken verbatim from the reference fixture', () => {
    const decoded = decodeNspEnvelope(parseXml(CURVE_POINT_BEGIN_XML));

    expect(decoded).toEqual({
      kind: 'curvePoint',
      entry: {
        kind: 'curvePoint',
        kilometre: [],
        curvePointType: 'begin',
        curveType: 'Horizontal',
        speeds: [
          { trainSeries: 'A', speed: 120 },
          { trainSeries: 'D', speed: 115 },
        ],
      },
    });
  });

  it('round-trips a begin entry byte-identically through decode → encode', () => {
    const decoded = decodeNspEnvelope(parseXml(CURVE_POINT_BEGIN_XML));
    const encoded = encodeFixtureEntry(decoded, { teltsiCompany: '1085' });

    expect(encodeXmlString(encoded)).toBe(CURVE_POINT_BEGIN_XML);
  });

  it('decodes and re-encodes an end marker without emitting begin-only fields', () => {
    const decoded = decodeNspEnvelope(parseXml(CURVE_POINT_END_XML));

    expect(decoded).toEqual({
      kind: 'curvePoint',
      entry: {
        kind: 'curvePoint',
        kilometre: [],
        curvePointType: 'end',
      },
    });

    const encoded = encodeFixtureEntry(decoded, { teltsiCompany: '1085' });
    expect(encodeXmlString(encoded)).toBe(CURVE_POINT_END_XML);
  });
});

describe('xml-in-string helpers', () => {
  it('round-trip xmlCurveSpeed values byte-identically', () => {
    const raw =
      '<curveSpeed><speeds><v trainSeries="A" speed="120"/><v trainSeries="D" speed="115"/></speeds></curveSpeed>';

    expect(encodeXmlString(decodeXmlString(raw))).toBe(raw);
  });

  it('escapes attribute special characters on serialisation', () => {
    const encoded = encodeXmlString({
      kind: 'element',
      name: 'wrap',
      attributes: [{ name: 'note', value: 'a & b <c> "d"' }],
      children: [],
    });

    expect(encoded).toBe('<wrap note="a &amp; b &lt;c&gt; &quot;d&quot;"/>');
    expect(decodeXmlString(encoded).attributes[0].value).toBe('a & b <c> "d"');
  });
});

describe('opaque NSP fallback', () => {
  it('round-trips unknown NSP_GroupName values byte-identically', () => {
    const decoded = decodeNspEnvelope(parseXml(STATION_SPEED_XML));

    expect(decoded.kind).toBe('opaqueNsp');
    const encoded = encodeFixtureEntry(decoded, { teltsiCompany: '1085' });
    expect(encodeXmlString(encoded)).toBe(STATION_SPEED_XML);
  });

  it('preserves parameter attribute order across the round-trip', () => {
    const decoded = decodeNspEnvelope(parseXml(STATION_SPEED_XML));
    if (decoded.kind !== 'opaqueNsp') throw new Error('expected opaque fallback');

    const parameterAttrNames = decoded.element.children
      .filter((child): child is OpaqueXmlElement => child.kind === 'element')
      .map((child) => child.attributes.map((attribute) => attribute.name).join(','));

    expect(parameterAttrNames).toEqual(['name,value', 'name,value']);
  });
});
