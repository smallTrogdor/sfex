import { ComponentFixture, TestBed } from '@angular/core/testing';
import { unzipSync, strFromU8 } from 'fflate';
import { LintRunner, WorkspaceStore } from '../../data-access';
import type { Journey } from '../../domain';
import {
  Export,
  buildArchiveName,
  buildJourneyProfileName,
  buildSegmentProfileName,
  buildTrainCharacteristicsName,
} from './export';

async function render(): Promise<{
  fixture: ComponentFixture<Export>;
  component: Export;
  store: WorkspaceStore;
}> {
  await TestBed.configureTestingModule({
    imports: [Export],
    providers: [WorkspaceStore, LintRunner],
  }).compileComponents();
  const fixture = TestBed.createComponent(Export);
  await fixture.whenStable();
  return {
    fixture,
    component: fixture.componentInstance,
    store: TestBed.inject(WorkspaceStore),
  };
}

const sampleJourney = (): Journey => ({
  journeyProfile: {
    version: '3',
    status: 'Published',
    trainIdentification: {
      kind: 'element',
      name: 'TrainIdentification',
      attributes: [{ name: 'otn', value: 'IC61' }],
      children: [],
    },
    segmentProfileReferences: [
      {
        targetId: 'sp-1',
        majorVersion: '01',
        trainCharacteristicsRefs: [],
      },
    ],
  },
  segmentProfiles: [{ id: 'sp-1', majorVersion: '01', minorVersion: '002', lengthMeters: 100 }],
  trainCharacteristics: [{ id: 'tc-1', majorVersion: '01', minorVersion: '001' }],
});

describe('Export helpers', () => {
  it('builds SFERA-shaped file names from identifiers', () => {
    const journey = sampleJourney();
    expect(buildJourneyProfileName(journey)).toBe('JourneyProfile_IC61_3.xml');
    expect(buildSegmentProfileName('sp-1', '01', '002')).toBe('SegmentProfile_sp-1_01.002.xml');
    expect(buildTrainCharacteristicsName('tc-1', '01', '001')).toBe(
      'TrainCharacteristics_tc-1_01.001.xml',
    );
    expect(buildArchiveName(journey)).toBe('IC61-3.zip');
  });

  it('uses safe defaults when identifiers are missing', () => {
    expect(buildSegmentProfileName(undefined, undefined, undefined)).toBe(
      'SegmentProfile_sp_0.0.xml',
    );
  });
});

describe('Export feature', () => {
  it('is disabled until a Journey Profile is loaded', async () => {
    const { component } = await render();
    expect(component['disabledReason']()).toBe('No Journey Profile loaded.');
  });

  it('round-trips opaque payloads through the export bundle', async () => {
    const { component, store } = await render();
    const journey = sampleJourney();
    const opaqueFeatures = {
      kind: 'element' as const,
      name: 'TC_Features',
      attributes: [{ name: 'xyz', value: 'keep-me' }],
      children: [],
    };
    journey.trainCharacteristics[0] = {
      ...journey.trainCharacteristics[0],
      opaqueChildren: [opaqueFeatures],
    };
    store.replaceJourney(journey);
    await Promise.resolve();

    const observed: { name: string; bytes: Uint8Array }[] = [];
    const originalAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function stubbedClick() {
      // no-op: we inspect what was prepared, not what the browser downloads.
    };
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = (blob: Blob) => {
      void blob.arrayBuffer().then((buffer) => {
        observed.push({ name: 'out.zip', bytes: new Uint8Array(buffer) });
      });
      return 'blob:stub';
    };
    URL.revokeObjectURL = () => undefined;

    try {
      await component.exportJourney();
    } finally {
      HTMLAnchorElement.prototype.click = originalAnchorClick;
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }

    await new Promise((resolve) => setTimeout(resolve, 0));
    const capture = observed[0];
    expect(capture).toBeDefined();
    const entries = unzipSync(capture.bytes);
    const tcFile = entries['TrainCharacteristics_tc-1_01.001.xml'];
    expect(tcFile).toBeDefined();
    expect(strFromU8(tcFile)).toContain('xyz="keep-me"');
  });
});
