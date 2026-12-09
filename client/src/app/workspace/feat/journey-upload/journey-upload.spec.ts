import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { SbbFileChangeEvent } from '@sbb-esta/lyne-elements/file-selector.pure.js';
import { WorkspaceStore } from '../../data-access';
import { JourneyUpload } from './journey-upload';

const JP = new File(
  [
    `<JourneyProfile>
      <TrainIdentification>
        <OTN_ID><teltsi_OperationalTrainNumber>719</teltsi_OperationalTrainNumber></OTN_ID>
      </TrainIdentification>
      <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0"/>
      <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0"/>
      <SegmentProfileReference SP_ID="SP_GONE" SP_VersionMajor="1" SP_VersionMinor="0"/>
    </JourneyProfile>`,
  ],
  'jp.xml',
);
const SP_A = segmentProfile('SP_A', 'sp-a.xml');
const SP_B = segmentProfile('SP_B', 'sp-b.xml');
const SP_OTHER = segmentProfile('SP_OTHER', 'sp-other.xml');
const TC = new File(['<TrainCharacteristics/>'], 'tc.xml');
const BROKEN = new File(['<SegmentProfile>'], 'broken.xml');
const DS_STORE = new File([new Uint8Array([0, 0, 0, 1, 66, 117, 100, 49])], '.DS_Store');
const MESSAGE = new File(['<SFERA_G2B_ReplyMessage/>'], 'message.xml');

function segmentProfile(id: string, fileName: string): File {
  return new File(
    [`<SegmentProfile SP_ID="${id}" SP_VersionMajor="1" SP_VersionMinor="0"/>`],
    fileName,
  );
}

describe('JourneyUpload', () => {
  let fixture: ComponentFixture<JourneyUpload>;
  let page: HTMLElement;
  let store: WorkspaceStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JourneyUpload],
      providers: [WorkspaceStore],
    }).compileComponents();
    fixture = TestBed.createComponent(JourneyUpload);
    page = fixture.nativeElement;
    store = TestBed.inject(WorkspaceStore);
    await fixture.whenStable();
  });

  async function drop(files: readonly File[], target: Element | null): Promise<void> {
    const upload = vi.spyOn(store, 'upload');
    target?.dispatchEvent(new SbbFileChangeEvent(files));
    await upload.mock.results.at(-1)?.value;
    upload.mockRestore();
    await fixture.whenStable();
  }

  async function dropOnBar(files: readonly File[]): Promise<void> {
    const transfer = new DataTransfer();
    files.forEach((file) => transfer.items.add(file));
    const upload = vi.spyOn(store, 'upload');
    page
      .querySelector('[aria-label="Replace the Journey"]')
      ?.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }));
    await upload.mock.results[0]?.value;
    upload.mockRestore();
    await fixture.whenStable();
  }

  function dropzone(): (Element & { files: readonly File[] }) | null {
    return page.querySelector('sbb-file-selector-dropzone');
  }

  function rows(): string[][] {
    return Array.from(page.querySelectorAll('tbody tr'), (row) =>
      Array.from(row.querySelectorAll('td'), (cell) => cell.textContent?.trim() ?? ''),
    ).map(([status, type, file, , note]) => [status, type, file, note]);
  }

  it('takes every dropped file and empties the Lyne list of picked files', async () => {
    const files = [JP, DS_STORE];

    await drop(files, dropzone());

    expect(store.importedFiles().map((file) => file.fileName)).toEqual(['jp.xml', '.DS_Store']);
    expect(dropzone()?.files ?? []).toEqual([]);
  });

  it('lists skipped files first, then unused files, then the used files by type and journey order', async () => {
    await drop([TC, SP_A, BROKEN, JP, SP_OTHER, DS_STORE, SP_B, MESSAGE], dropzone());

    expect(rows()).toEqual([
      [
        'Skipped',
        'SFERA_G2B_ReplyMessage',
        'message.xml',
        'Unsupported root SFERA_G2B_ReplyMessage',
      ],
      ['Skipped', '', 'broken.xml', 'Not well-formed XML'],
      ['Skipped', '', '.DS_Store', 'Not well-formed XML'],
      ['Unused', 'SegmentProfile', 'sp-other.xml', 'The JourneyProfile does not reference it'],
      ['Used', 'JourneyProfile', 'jp.xml', ''],
      ['Used', 'SegmentProfile', 'sp-b.xml', ''],
      ['Used', 'SegmentProfile', 'sp-a.xml', ''],
      ['Used', 'TrainCharacteristics', 'tc.xml', ''],
    ]);
  });

  it('warns about a message whose SFERA version has another major number', async () => {
    const message = (fileName: string, version: string): File =>
      new File(
        [
          `<SFERA_G2B_ReplyMessage><MessageHeader SFERA_version="${version}"/></SFERA_G2B_ReplyMessage>`,
        ],
        fileName,
      );

    await drop([message('old.xml', '3.00'), message('new.xml', '4.01')], dropzone());

    expect(rows().map(([, , file, note]) => [file, note])).toEqual([
      [
        'old.xml',
        'Unsupported root SFERA_G2B_ReplyMessage. The message states SFERA version 3.00. ' +
          'Sfera Explorer follows SFERA 4.00. A version with another major number is not compatible.',
      ],
      ['new.xml', 'Unsupported root SFERA_G2B_ReplyMessage'],
    ]);
  });

  it('notes a second JourneyProfile and a second TrainCharacteristics', async () => {
    const secondJourneyProfile = new File([await JP.text()], 'jp-2.xml');
    const secondTrainCharacteristics = new File(['<TrainCharacteristics/>'], 'tc-2.xml');

    await drop([JP, TC, secondJourneyProfile, secondTrainCharacteristics], dropzone());

    expect(rows().slice(0, 2)).toEqual([
      ['Unused', 'JourneyProfile', 'jp-2.xml', 'A second JourneyProfile'],
      ['Unused', 'TrainCharacteristics', 'tc-2.xml', 'A second TrainCharacteristics'],
    ]);
  });

  it('replaces the drop zone with a bar that names the train once a Journey is loaded', async () => {
    expect(page.textContent).not.toContain('loaded from');

    await drop([JP, SP_A, SP_B], dropzone());

    expect(dropzone()).toBeNull();
    expect(page.querySelector('[aria-label="Replace the Journey"]')?.textContent).toContain(
      'Train 719 loaded from 3 files. Drop files here to replace the Journey.',
    );
  });

  it('keeps the drop zone when no file could be read', async () => {
    await drop([BROKEN], dropzone());

    expect(dropzone()).not.toBeNull();
    expect(rows()).toEqual([['Skipped', '', 'broken.xml', 'Not well-formed XML']]);
  });

  function chips(): string[] {
    return Array.from(page.querySelectorAll('sbb-tag'), (tag) =>
      (tag.textContent ?? '').replace(/\s+/g, ' ').trim(),
    );
  }

  function chip(label: string): HTMLElement {
    const found = Array.from(page.querySelectorAll<HTMLElement>('sbb-tag')).find((tag) =>
      tag.textContent?.trim().startsWith(label),
    );
    if (!found) {
      throw new Error(`No chip ${label}`);
    }
    return found;
  }

  function fileNames(): string[] {
    return rows().map(([, , file]) => file);
  }

  function unresolvedLine(): string | undefined {
    return Array.from(page.querySelectorAll('p'))
      .map((paragraph) => paragraph.textContent?.trim() ?? '')
      .find((text) => text.startsWith('The JourneyProfile has'));
  }

  it('counts the files per chip and shows only the files of the chosen chip', async () => {
    await drop([TC, SP_A, BROKEN, JP, SP_OTHER, SP_B], dropzone());

    expect(chips()).toEqual([
      'All 6',
      'Needs attention 2',
      'JourneyProfile 1',
      'SegmentProfile 3',
      'TrainCharacteristics 1',
    ]);

    chip('Needs attention').click();
    await fixture.whenStable();
    expect(fileNames()).toEqual(['broken.xml', 'sp-other.xml']);

    chip('SegmentProfile').click();
    await fixture.whenStable();
    expect(fileNames()).toEqual(['sp-other.xml', 'sp-b.xml', 'sp-a.xml']);

    chip('All').click();
    await fixture.whenStable();
    expect(fileNames()).toHaveLength(6);
  });

  it('narrows the rows to the file names that contain the search', async () => {
    await drop([JP, SP_A, SP_B, TC], dropzone());
    const search = page.querySelector<HTMLInputElement>('input[type="search"]');

    search!.value = 'SP-';
    search!.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(fileNames()).toEqual(['sp-b.xml', 'sp-a.xml']);
    expect(page.textContent).toContain('2 of 4 files');
  });

  it('names the unresolved SegmentProfileReferences, until an upload resolves them all', async () => {
    await drop([JP, SP_B], dropzone());

    expect(unresolvedLine()).toBe(
      'The JourneyProfile has 2 unresolved SegmentProfileReferences. Their SegmentProfiles are missing or were skipped: SP_A, SP_GONE.',
    );

    await dropOnBar([JP, SP_A, SP_B, segmentProfile('SP_GONE', 'sp-gone.xml')]);

    expect(unresolvedLine()).toBeUndefined();
  });

  it('gives the shown files, the total files and the total size below the table', async () => {
    const large = new File(['<TrainCharacteristics/>'.padEnd(2048)], 'large.xml');

    await drop([large], dropzone());

    expect(page.textContent).toContain('1 of 1 file, 2.0 kB in total.');
  });

  it('replaces the Journey with the files dropped on the bar', async () => {
    await drop([JP, SP_A], dropzone());

    await dropOnBar([TC]);

    expect(rows()).toEqual([['Used', 'TrainCharacteristics', 'tc.xml', '']]);
    expect(page.textContent).toContain('Journey loaded from 1 file.');
  });
});
