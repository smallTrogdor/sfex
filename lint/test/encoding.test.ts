import { expect, test } from 'vitest';
import { lint } from '../src/index';
import { errors } from './errors';

test('a valid document in ISO-8859-1 with characters outside ASCII gives no diagnostics', async () => {
  const text = [
    '<?xml version="1.0" encoding="ISO-8859-1"?>',
    '<SegmentProfile SP_ID="SP-1" SP_VersionMajor="1" SP_Length="1200">',
    '  <SP_Zone><IM_ID>ZZ99</IM_ID></SP_Zone>',
    '  <SP_Points>',
    '    <TimingPoint TP_ID="TP-1" location="0"><TP_Name name="Bärenhöhe Süd"/></TimingPoint>',
    '  </SP_Points>',
    '</SegmentProfile>',
  ].join('\n');
  // A fixture file in ISO-8859-1 would not survive an editor that saves as UTF-8.
  const content = Buffer.from(text, 'latin1');

  const diagnostics = errors(await lint([{ key: 'latin1.xml', content }]));

  expect(diagnostics).toEqual([]);
});
