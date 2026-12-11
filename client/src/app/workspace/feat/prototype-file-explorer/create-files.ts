// PROTOTYPE, throwaway. Writes the XML of created Journey files as text. The real flow builds
// them in data-access and gives each an empty Baseline.
import type { SegmentProfileSummary } from '../../data-access';
import { randomId, type AddRequest } from './explorer-model';

const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';

function escape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

/** The file name pattern from #95: `<root>_<id>_v0.0.xml`. */
export function createdFileName(root: 'JP' | 'SP' | 'TC', id: string): string {
  return `${root}_${id.replace(/[^A-Za-z0-9_-]/g, '-')}_v0.0.xml`;
}

function reference(id: string, major: string, minor: string, imId: string): string {
  return [
    `  <SegmentProfileReference SP_ID="${escape(id)}" SP_VersionMajor="${escape(major)}" SP_VersionMinor="${escape(minor)}" SP_Direction="Nominal">`,
    '    <SP_Zone>',
    `      <IM_ID>${escape(imId)}</IM_ID>`,
    '    </SP_Zone>',
    '  </SegmentProfileReference>',
  ].join('\n');
}

/**
 * The files the request creates. A created JourneyProfile references every SegmentProfile of the
 * Journey in upload order, then the new ones in form order.
 */
export function createFiles(
  request: AddRequest,
  existing: readonly SegmentProfileSummary[],
): readonly File[] {
  const files: File[] = [];
  const file = (name: string, lines: readonly string[]): void => {
    files.push(new File([[DECLARATION, ...lines].join('\n') + '\n'], name, { type: 'text/xml' }));
  };

  for (const segment of request.segments) {
    file(createdFileName('SP', segment.id), [
      `<SegmentProfile SP_ID="${escape(segment.id)}" SP_VersionMajor="0" SP_VersionMinor="0" SP_Length="${escape(segment.length)}" SP_Status="Valid">`,
      '  <SP_Zone>',
      `    <IM_ID>${escape(request.imId)}</IM_ID>`,
      '  </SP_Zone>',
      '</SegmentProfile>',
    ]);
  }
  if (request.trainCharacteristics) {
    const id = randomId('TC_');
    file(createdFileName('TC', id), [
      `<TrainCharacteristics TC_ID="${id}" TC_VersionMajor="0" TC_VersionMinor="0">`,
      `  <TC_RU_ID>${escape(request.ruId)}</TC_RU_ID>`,
      '  <TC_Features/>',
      '</TrainCharacteristics>',
    ]);
  }
  if (request.journeyProfile) {
    file(createdFileName('JP', randomId('')), [
      '<JourneyProfile JP_Status="Valid" JP_Version="0">',
      '  <TrainIdentification/>',
      ...existing.map((segment) =>
        reference(segment.id, segment.versionMajor, segment.versionMinor, segment.imId),
      ),
      ...request.segments.map((segment) => reference(segment.id, '0', '0', request.imId)),
      '</JourneyProfile>',
    ]);
  }
  return files;
}
