// Writes synthetic Journeys for the benchmarks into client/tmp/bench/journeys (gitignored).
//
// The fixture Journey in resources/ has 391 SegmentProfiles and 532 JourneyPoints. A Journey at
// scale k repeats every SegmentProfileReference k times. Each repeat after the first refers to a
// copy of the SegmentProfile with a new SP_ID, and its times move one day later per repeat, so
// the times stay in order. Only the last repeat keeps End_of_Journey.
//
// The content mode models what the client would read if it modeled more of the files:
// - today: the files as they are.
// - points: one extra Signal per KilometreReferencePoint and NetworkSpecificPoint (#129).
// - all: also one extra Signal per NetworkSpecificParameter.
// The extra Signals stand in for JourneyPoints that the index would read.
//
// Usage: node bench/generate-journeys.mjs [scales...]   (default 1 2 5 10)

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const resources = resolve(here, '../../resources');
const out = resolve(here, '../tmp/bench/journeys');
const scales = process.argv.slice(2).map(Number).filter(Boolean);
const MODES = ['today', 'points', 'all'];

const read = (folder) =>
  readdirSync(join(resources, folder))
    .filter((name) => name.endsWith('.xml'))
    .sort()
    .map((name) => ({ name, text: readFileSync(join(resources, folder, name), 'utf8') }));

const [journeyProfile] = read('JP');
const segmentProfiles = read('SP');
const trainCharacteristics = read('TC');

/** Adds one Signal per modeled element to SP_Points, in location order. */
function modelContent(text, mode, profileNumber) {
  if (mode === 'today') {
    return { text, added: 0 };
  }
  const locations = [];
  for (const match of text.matchAll(
    /<(KilometreReferencePoint|NetworkSpecificPoint)\b[^>]*\blocation="([^"]+)"/g,
  )) {
    locations.push(Number(match[2]));
  }
  if (mode === 'all') {
    // A NetworkSpecificParameter has no location: take the nearest one before it in the file.
    for (const match of text.matchAll(/<NetworkSpecificParameter\b/g)) {
      const before = text.slice(0, match.index);
      const found = [...before.matchAll(/\b(?:location|startLocation)="([^"]+)"/g)].at(-1);
      locations.push(found ? Number(found[1]) : 0);
    }
  }
  const open = text.indexOf('<SP_Points>');
  const close = text.indexOf('  </SP_Points>');
  if (open < 0 || close < 0) {
    return { text, added: 0 };
  }
  const inner = text.slice(open + '<SP_Points>'.length, close);
  const chunks = inner.split(/\n(?=    <[A-Za-z])/).filter((chunk) => chunk.trim());
  const points = chunks.map((chunk) => ({
    chunk: chunk.replace(/^\n/, ''),
    location: Number(/\blocation="([^"]+)"/.exec(chunk)?.[1] ?? 0),
  }));
  locations.forEach((location, index) =>
    points.push({
      location,
      chunk: [
        '    <Signal>',
        `      <Signal_ID signal_ID_Physical="bench-${profileNumber}-${index}" location="${location}"/>`,
        '      <SignalFunction>block</SignalFunction>',
        `      <SignalPhysicalCharacteristics visualIdentifier="M${index}"/>`,
        '    </Signal>',
      ].join('\n'),
    }),
  );
  // Stable sort keeps the document order of points at the same location.
  points.sort((a, b) => a.location - b.location);
  const body = '\n' + points.map((point) => point.chunk).join('\n') + '\n';
  return {
    text: text.slice(0, open + '<SP_Points>'.length) + body + text.slice(close),
    added: locations.length,
  };
}

/** A new SP_ID for a copy. SP_ID allows 32 characters, so the copy overwrites the first ones. */
function copyId(id, copy) {
  return `B${copy}${id.slice(1 + String(copy).length)}`;
}

function shiftDays(text, days) {
  return text.replace(/(\d{4}-\d{2}-\d{2})T/g, (_, date) => {
    const shifted = new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000);
    return `${shifted.toISOString().slice(0, 10)}T`;
  });
}

function buildJourneyProfile(scale) {
  const text = journeyProfile.text;
  const first = text.indexOf('  <SegmentProfileReference');
  const last = text.lastIndexOf('</SegmentProfileReference>') + '</SegmentProfileReference>'.length;
  const head = text.slice(0, first);
  const references = text.slice(first, last);
  const tail = text.slice(last);
  const repeats = [];
  for (let copy = 0; copy < scale; copy++) {
    let block = references;
    if (copy > 0) {
      block = block.replace(
        /(<SegmentProfileReference\b[^>]*\bSP_ID=")([^"]+)"/g,
        (_, start, id) => `${start}${copyId(id, copy)}"`,
      );
      block = block.replace(
        /\s*<TrainCharacteristicsRef\b[\s\S]*?<\/TrainCharacteristicsRef>/g,
        '',
      );
      block = block.replace(/TP_Information="Start_of_Journey"/g, 'TP_Information="None"');
      block = shiftDays(block, copy);
    }
    if (copy < scale - 1) {
      block = block.replace(/TP_Information="End_of_Journey"/g, 'TP_Information="None"');
    }
    repeats.push(block);
  }
  return head + repeats.join('\n') + tail;
}

const ids = segmentProfiles.map((sp) => /<SegmentProfile\b[^>]*\bSP_ID="([^"]+)"/.exec(sp.text)[1]);
const allIds = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((copy) => ids.map((id) => copyId(id, copy)));
if (new Set([...ids, ...allIds]).size !== ids.length * 10) {
  throw new Error('The copies of the SP_IDs are not unique.');
}

rmSync(out, { recursive: true, force: true });
for (const mode of MODES) {
  for (const scale of scales.length ? scales : [1, 2, 5, 10]) {
    const folder = join(out, `${mode}-x${scale}`);
    mkdirSync(folder, { recursive: true });
    const files = [];
    let bytes = 0;
    let added = 0;
    const write = (name, text) => {
      writeFileSync(join(folder, name), text);
      files.push(name);
      bytes += Buffer.byteLength(text);
    };
    write(journeyProfile.name, buildJourneyProfile(scale));
    for (const tc of trainCharacteristics) {
      write(tc.name, tc.text);
    }
    for (let copy = 0; copy < scale; copy++) {
      for (const [profileNumber, sp] of segmentProfiles.entries()) {
        const modeled = modelContent(sp.text, mode, profileNumber);
        added += modeled.added;
        const text =
          copy === 0
            ? modeled.text
            : modeled.text.replace(
                /(<SegmentProfile\b[^>]*\bSP_ID=")([^"]+)"/,
                (_, start, id) => `${start}${copyId(id, copy)}"`,
              );
        write(copy === 0 ? sp.name : sp.name.replace(/\.xml$/, `_b${copy}.xml`), text);
      }
    }
    const journeyPoints = scale * 532 + added;
    writeFileSync(
      join(folder, 'manifest.json'),
      JSON.stringify(
        {
          mode,
          scale,
          journeyPoints,
          segmentProfiles: scale * segmentProfiles.length,
          bytes,
          files,
        },
        null,
        2,
      ),
    );
    console.log(
      `${mode}-x${scale}: ${files.length} files, ${(bytes / 1e6).toFixed(1)} MB, ~${journeyPoints} JourneyPoints`,
    );
  }
}
