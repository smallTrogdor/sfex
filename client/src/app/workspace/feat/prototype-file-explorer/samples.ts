// PROTOTYPE, throwaway. Sample Journeys, served as assets under `prototype/` (see angular.json).
// `small` holds the store test fixtures, and `big` holds the fixture Journey of `resources/`.
import type { WorkspaceStore } from '../../data-access';

export type SampleKind = 'empty' | 'small' | 'big' | 'upload';

async function fetchFile(path: string): Promise<File> {
  const response = await fetch(path.split('/').map(encodeURIComponent).join('/'));
  return new File([await response.blob()], path.split('/').at(-1) ?? path, { type: 'text/xml' });
}

const fetchAll = (paths: readonly string[]): Promise<File[]> => Promise.all(paths.map(fetchFile));

/** A JourneyProfile and two of its three SegmentProfiles. No TrainCharacteristics. */
const SMALL = [
  'prototype/small/SFERA_JP_TEST.xml',
  'prototype/small/SFERA_SP_LONG.xml',
  'prototype/small/SFERA_SP_SHORT.xml',
];

const NEW_SEGMENT = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="SP_EXTRA" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="4200" SP_Name="Chilchberg - Dorfmatt" SP_Status="Valid">
  <SP_Zone>
    <IM_ID>1285</IM_ID>
  </SP_Zone>
</SegmentProfile>
`;

/**
 * An upload that shows every row of the upload dialog on top of the small sample: a replacement, a
 * new SegmentProfile, a new TrainCharacteristics and two skipped files. Edit Bachtal or
 * Chilchberg first to see a replacement that loses edits.
 */
async function sampleUpload(): Promise<File[]> {
  const [short, ...rest] = await fetchAll([
    'prototype/small/SFERA_SP_SHORT.xml',
    'prototype/small/SFERA_TC_TEST.xml',
    'prototype/small/not-well-formed.xml',
    'prototype/small/unsupported-root.xml',
  ]);
  const changed = (await short.text()).replace('Bachtal - Chilchberg', 'Bachtal - Chilchberg, new');
  return [
    new File([changed], 'SFERA_SP_SHORT_from_colleague.xml', { type: 'text/xml' }),
    new File([NEW_SEGMENT], 'SFERA_SP_EXTRA.xml', { type: 'text/xml' }),
    ...rest,
  ];
}

export async function loadSample(store: WorkspaceStore, kind: SampleKind): Promise<void> {
  if (kind === 'upload') {
    await store.stageUpload(await sampleUpload());
    return;
  }
  store.clear();
  if (kind === 'small') {
    await store.upload(await fetchAll(SMALL));
  }
  if (kind === 'big') {
    const manifest = (await (await fetch('prototype/big-manifest.txt')).text()).trim().split('\n');
    await store.upload(await fetchAll(manifest.map((path) => `prototype/big/${path}`)));
  }
}
