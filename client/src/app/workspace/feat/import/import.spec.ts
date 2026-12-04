import { ComponentFixture, TestBed } from '@angular/core/testing';
import { zipSync, strToU8 } from 'fflate';
import { WorkspaceStore } from '../../data-access';
import { Import, type ImportToast } from './import';

async function render(): Promise<{
  fixture: ComponentFixture<Import>;
  component: Import;
  store: WorkspaceStore;
  toasts: ImportToast[];
}> {
  await TestBed.configureTestingModule({
    imports: [Import],
    providers: [WorkspaceStore],
  }).compileComponents();
  const fixture = TestBed.createComponent(Import);
  const toasts: ImportToast[] = [];
  fixture.componentInstance.toast.subscribe((toast) => toasts.push(toast));
  await fixture.whenStable();
  return {
    fixture,
    component: fixture.componentInstance,
    store: TestBed.inject(WorkspaceStore),
    toasts,
  };
}

function textFile(name: string, content: string, type = 'application/xml'): File {
  return new File([content], name, { type });
}

const jpXml = `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile JP_Status="Published" JP_Version="1">
  <TrainIdentification>
    <OperationalTrainNumber otn="IC61"/>
  </TrainIdentification>
  <SegmentProfileReference SP_ID="sp-1" SP_VersionMajor="01"><SP_Zone/></SegmentProfileReference>
</JourneyProfile>
`;

const spXml = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="sp-1" SP_VersionMajor="01" SP_Length="100"><SP_Zone/></SegmentProfile>
`;

const tcXml = `<?xml version="1.0" encoding="UTF-8"?>
<TrainCharacteristics TC_ID="tc-1" TC_VersionMajor="01">
  <TC_RU_ID RU_Code="1085"/>
  <TC_Features/>
</TrainCharacteristics>
`;

describe('Import', () => {
  it('imports loose XML files', async () => {
    const { component, store } = await render();
    await component.import([textFile('jp.xml', jpXml), textFile('sp.xml', spXml)]);

    expect(store.segmentProfiles()).toHaveLength(1);
    expect(store.segmentProfileReferences()).toHaveLength(1);
    expect(store.journeyProfile().version).toBe('1');
  });

  it('imports a zip containing all three message types', async () => {
    const { component, store } = await render();
    const zip = zipSync({
      'JourneyProfile.xml': strToU8(jpXml),
      'SegmentProfile_sp-1.xml': strToU8(spXml),
      'TrainCharacteristics_tc-1.xml': strToU8(tcXml),
    });
    await component.import([
      new File([zip as unknown as BlobPart], 'bundle.zip', { type: 'application/zip' }),
    ]);

    expect(store.segmentProfiles().map((sp) => sp.id)).toEqual(['sp-1']);
    expect(store.trainCharacteristics().map((tc) => tc.id)).toEqual(['tc-1']);
  });

  it('rejects an import that does not contain a JourneyProfile', async () => {
    const { component, toasts } = await render();
    await component.import([textFile('sp.xml', spXml)]);

    expect(toasts.at(-1)?.severity).toBe('error');
    expect(toasts.at(-1)?.message).toContain('JourneyProfile');
  });

  it('rejects duplicate SegmentProfile definitions', async () => {
    const { component, toasts } = await render();
    await component.import([
      textFile('jp.xml', jpXml),
      textFile('sp-a.xml', spXml),
      textFile('sp-b.xml', spXml),
    ]);

    expect(toasts.at(-1)?.severity).toBe('error');
    expect(toasts.at(-1)?.message).toContain('Duplicate');
  });

  it('rejects an unsupported file type', async () => {
    const { component, toasts } = await render();
    await component.import([textFile('notes.txt', 'just text', 'text/plain')]);

    expect(toasts.at(-1)?.severity).toBe('error');
    expect(toasts.at(-1)?.message).toContain('Unsupported');
  });

  it('skips G2B_EventPayload files and reports the count in the success toast', async () => {
    const eventXml = `<?xml version="1.0" encoding="UTF-8"?>\n<G2B_EventPayload/>\n`;
    const { component, toasts } = await render();
    await component.import([
      textFile('jp.xml', jpXml),
      textFile('sp.xml', spXml),
      textFile('SFERA_Event_1513_1.xml', eventXml),
      textFile('SFERA_Event_1513_2.xml', eventXml),
    ]);

    expect(toasts.at(-1)?.severity).toBe('success');
    expect(toasts.at(-1)?.message).toContain('skipped 2 event payload');
  });
});
