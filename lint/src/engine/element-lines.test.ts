import { expect, test } from 'vitest';
import { elementLines } from './element-lines';

function utf8(...lines: string[]): Uint8Array {
  return new TextEncoder().encode(lines.join('\n'));
}

/** Encodes the text as UTF-16 with a byte order mark, one code unit per character. */
function utf16(text: string, endian: 'little' | 'big'): Uint8Array {
  const bytes = new Uint8Array(2 * (text.length + 1));
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0xfeff, endian === 'little');
  for (let index = 0; index < text.length; index++) {
    view.setUint16(2 * (index + 1), text.charCodeAt(index), endian === 'little');
  }
  return bytes;
}

function linesOf(content: Uint8Array, ...paths: string[]): Record<string, number> {
  return Object.fromEntries(elementLines(content, paths));
}

test('the line of an element is the line where its start tag ends', () => {
  const content = utf8(
    '<SegmentProfile',
    '  SP_ID="SP-1"',
    '  SP_VersionMajor="1">',
    '</SegmentProfile>',
  );

  expect(linesOf(content, '/SegmentProfile')).toEqual({ '/SegmentProfile': 3 });
});

test('siblings of the same name are told apart by their index', () => {
  const content = utf8(
    '<SP_Points>',
    '  <TimingPoint/>',
    '  <Signal/>',
    '  <TimingPoint/>',
    '</SP_Points>',
  );

  expect(
    linesOf(content, '/SP_Points/TimingPoint[1]', '/SP_Points/TimingPoint[2]', '/SP_Points/Signal'),
  ).toEqual({
    '/SP_Points/TimingPoint[1]': 2,
    '/SP_Points/TimingPoint[2]': 4,
    '/SP_Points/Signal': 3,
  });
});

test('markup inside a comment, a CDATA section or a processing instruction is not an element', () => {
  const content = utf8(
    '<?xml version="1.0"?>',
    '<?pi <Signal/> ?>',
    '<SP_Points>',
    '  <!-- <Signal/> -->',
    '  <Note><![CDATA[<Signal/>]]></Note>',
    '  <Signal/>',
    '</SP_Points>',
  );

  expect(linesOf(content, '/SP_Points/Signal')).toEqual({ '/SP_Points/Signal': 6 });
});

test('a greater-than sign or a line break inside an attribute value does not end the start tag', () => {
  const content = utf8(
    '<SP_Points>',
    '  <Signal remark="a > b',
    'and more"/>',
    '  <Signal/>',
    '</SP_Points>',
  );

  expect(linesOf(content, '/SP_Points/Signal[1]', '/SP_Points/Signal[2]')).toEqual({
    '/SP_Points/Signal[1]': 3,
    '/SP_Points/Signal[2]': 4,
  });
});

test('line breaks in CRLF form count once', () => {
  const content = new TextEncoder().encode(
    '<SP_Points>\r\n  <Signal/>\r\n  <Signal/>\r\n</SP_Points>',
  );

  expect(linesOf(content, '/SP_Points/Signal[2]')).toEqual({ '/SP_Points/Signal[2]': 3 });
});

test('elements in a default namespace are named by their position among all siblings', () => {
  const content = utf8(
    '<SP_Points xmlns="urn:example:other">',
    '  <TimingPoint/>',
    '  <Signal/>',
    '</SP_Points>',
  );

  expect(linesOf(content, '/*', '/*/*[2]')).toEqual({ '/*': 1, '/*/*[2]': 3 });
});

test('an empty default namespace declaration names the children by their name again', () => {
  const content = utf8(
    '<SP_Points xmlns="urn:example:other">',
    '  <Group xmlns="">',
    '    <Signal/>',
    '  </Group>',
    '</SP_Points>',
  );

  expect(linesOf(content, '/*/Group/Signal')).toEqual({ '/*/Group/Signal': 3 });
});

test('an element with a namespace prefix is named by its prefixed name', () => {
  const content = utf8(
    '<o:SP_Points xmlns:o="urn:example:other">',
    '  <o:Signal/>',
    '</o:SP_Points>',
  );

  expect(linesOf(content, '/o:SP_Points/o:Signal')).toEqual({ '/o:SP_Points/o:Signal': 2 });
});

test('a name outside ASCII is found in UTF-8', () => {
  const content = utf8('<Strecke>', '  <Übergang/>', '</Strecke>');

  expect(linesOf(content, '/Strecke/Übergang')).toEqual({ '/Strecke/Übergang': 2 });
});

test('a document type declaration without an internal subset is skipped', () => {
  const content = utf8(
    '<!DOCTYPE SP_Points SYSTEM "a [b].dtd">',
    '<SP_Points>',
    '  <Signal/>',
    '</SP_Points>',
  );

  expect(linesOf(content, '/SP_Points/Signal')).toEqual({ '/SP_Points/Signal': 3 });
});

test('a document type declaration with an internal subset gives no line at all', () => {
  const content = utf8(
    '<!DOCTYPE SP_Points [ <!ENTITY e "x"> ]>',
    '<SP_Points>',
    '  <Signal/>',
    '</SP_Points>',
  );

  expect(linesOf(content, '/SP_Points', '/SP_Points/Signal')).toEqual({});
});

test.each(['little', 'big'] as const)(
  'a UTF-16 document in %s endian gives the lines',
  (endian) => {
    const content = utf16('<SP_Points>\n  <Signal/>\n</SP_Points>', endian);

    expect(linesOf(content, '/SP_Points/Signal')).toEqual({ '/SP_Points/Signal': 2 });
  },
);

test('a UTF-32 document gives no line at all', () => {
  const content = Uint8Array.of(0x00, 0x00, 0xfe, 0xff, 0x00, 0x00, 0x00, 0x3c);

  expect(linesOf(content, '/SP_Points')).toEqual({});
});

test('a path that is not in the document gives no entry', () => {
  const content = utf8('<SP_Points>', '  <Signal/>', '</SP_Points>');

  expect(linesOf(content, '/SP_Points/Signal', '/SP_Points/Signal[2]', '/Other')).toEqual({
    '/SP_Points/Signal': 2,
  });
});

test('no paths give no entries', () => {
  expect(linesOf(utf8('<SP_Points/>'))).toEqual({});
});
