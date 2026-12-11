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
const REQUEST = new File(['<SFERA_G2B_RequestMessage/>'], 'request.xml');

function segmentProfile(id: string, fileName: string): File {
  return new File(
    [`<SegmentProfile SP_ID="${id}" SP_VersionMajor="1" SP_VersionMinor="0"/>`],
    fileName,
  );
}

/** A `SFERA_G2B_ReplyMessage` that carries the given elements. */
function reply(fileName: string, ...payload: string[]): File {
  return new File(
    [
      '<SFERA_G2B_ReplyMessage><MessageHeader SFERA_version="4.00"/><G2B_ReplyPayload>' +
        payload.join('') +
        '</G2B_ReplyPayload></SFERA_G2B_ReplyMessage>',
    ],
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

  function bar(): HTMLElement | null {
    return page.querySelector('[aria-label="Add files to the Journey"]');
  }

  async function dropOnBar(files: readonly File[]): Promise<void> {
    const transfer = new DataTransfer();
    files.forEach((file) => transfer.items.add(file));
    const upload = vi.spyOn(store, 'upload');
    bar()?.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }));
    await upload.mock.results[0]?.value;
    upload.mockRestore();
    await fixture.whenStable();
  }

  function dropzone(): (Element & { files: readonly File[] }) | null {
    return page.querySelector('sbb-file-selector-dropzone');
  }

  /** Each row as status, type, file, Source file, diagnostics and note. */
  function rows(): string[][] {
    return Array.from(page.querySelectorAll('tbody tr'), (row) =>
      Array.from(row.querySelectorAll('td'), (cell) => cell.textContent?.trim() ?? ''),
    ).map(([status, type, file, source, , diagnostics, note]) => [
      status,
      type,
      file,
      source,
      diagnostics,
      note,
    ]);
  }

  function notes(): string[][] {
    return rows().map(([, , file, source, , note]) => [file || source, note]);
  }

  function fileNames(): string[] {
    return rows().map(([, , file, source]) => file || source);
  }

  it('takes every dropped file and empties the Lyne list of picked files', async () => {
    await drop([JP, DS_STORE], dropzone());

    expect(store.importRows().map((row) => row.sourceFile)).toEqual(['jp.xml', '.DS_Store']);
    expect(dropzone()?.files ?? []).toEqual([]);
  });

  it('names the accepted Source files in the label of the drop zone', () => {
    const label = (dropzone() as { accessibilityLabel?: string } | null)?.accessibilityLabel;

    expect(label).toContain('SFERA_G2B_ReplyMessage');
    expect(label).toContain('RelatedTrainInformation');
  });

  it('lists skipped files first, then the Journey files with lint counts by type and journey order', async () => {
    await drop([TC, SP_A, BROKEN, JP, SP_OTHER, DS_STORE, SP_B, MESSAGE], dropzone());

    expect(rows()).toEqual([
      ['Skipped', 'SFERA_G2B_ReplyMessage', '', 'message.xml', '', 'Carries no Journey files'],
      ['Skipped', '', '', 'broken.xml', '', 'Not well-formed XML'],
      ['Skipped', '', '', '.DS_Store', '', 'Not well-formed XML'],
      ['In Journey', 'JourneyProfile', 'jp.xml', 'jp.xml', '5 errors', ''],
      ['In Journey', 'SegmentProfile', 'sp-b.xml', 'sp-b.xml', '2 errors', ''],
      ['In Journey', 'SegmentProfile', 'sp-a.xml', 'sp-a.xml', '2 errors', ''],
      ['In Journey', 'SegmentProfile', 'sp-other.xml', 'sp-other.xml', '2 errors, 1 warning', ''],
      ['In Journey', 'TrainCharacteristics', 'tc.xml', 'tc.xml', '3 errors', ''],
    ]);
  });

  it('gives each SegmentProfile of a reply its own row, with the reply as Source file', async () => {
    await drop(
      [
        reply(
          'reply.xml',
          '<SegmentProfile SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0"/>',
          '<SegmentProfile SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0"/>',
        ),
      ],
      dropzone(),
    );

    expect(rows().map(([, type, file, source]) => [type, file, source])).toEqual([
      ['SegmentProfile', 'SegmentProfile_SP_A_v1.0.xml', 'reply.xml'],
      ['SegmentProfile', 'SegmentProfile_SP_B_v1.0.xml', 'reply.xml'],
    ]);
  });

  it('keeps the rows of a first reply when a second reply adds to the Journey', async () => {
    await drop([reply('jp-reply.xml', (await JP.text()).replace(/\n\s*/g, ''))], dropzone());

    await dropOnBar([
      reply(
        'sp-reply.xml',
        '<SegmentProfile SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0"/>',
        '<SegmentProfile SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0"/>',
      ),
    ]);

    expect(rows().map(([, , file, source]) => [file, source])).toEqual([
      ['JourneyProfile_719.xml', 'jp-reply.xml'],
      ['SegmentProfile_SP_B_v1.0.xml', 'sp-reply.xml'],
      ['SegmentProfile_SP_A_v1.0.xml', 'sp-reply.xml'],
    ]);
    expect(bar()?.textContent).toContain('Train 719 with 3 Journey files.');
  });

  it('skips a message that Sfera Explorer does not take as an unsupported root', async () => {
    await drop([REQUEST], dropzone());

    expect(rows()).toEqual([
      [
        'Skipped',
        'SFERA_G2B_RequestMessage',
        '',
        'request.xml',
        '',
        'Unsupported root SFERA_G2B_RequestMessage',
      ],
    ]);
  });

  it('warns about a message whose SFERA version has another major number, and still imports it', async () => {
    const message = (fileName: string, version: string): File =>
      new File(
        [
          `<SFERA_G2B_EventMessage><MessageHeader SFERA_version="${version}"/>` +
            '<G2B_EventPayload/></SFERA_G2B_EventMessage>',
        ],
        fileName,
      );

    await drop([message('old.xml', '3.00'), message('new.xml', '4.01')], dropzone());

    expect(rows().map(([status, , file, , , note]) => [status, file, note])).toEqual([
      [
        'In Journey',
        'old.xml',
        'The message states SFERA version 3.00. Sfera Explorer follows SFERA 4.00. ' +
          'A version with another major number is not compatible.',
      ],
      ['In Journey', 'new.xml', ''],
    ]);
  });

  it('notes the Skipped Journey files and the content a reply dropped', async () => {
    await drop(
      [
        reply(
          'reply.xml',
          '<JourneyProfile JP_Status="Invalid"/>',
          '<SegmentProfile SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0"/>',
          '<SegmentProfile SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0" SP_Status="Invalid"/>',
          '<G2B_MessageResponse result="OK"/>',
          '<PositionSpeed/>',
        ),
      ],
      dropzone(),
    );

    expect(rows().map(([status, , file, , , note]) => [status, file, note])).toEqual([
      ['In Journey', 'SegmentProfile_SP_A_v1.0.xml', ''],
      [
        'Not in Journey',
        'reply.xml',
        'Skipped with status Invalid. The message dropped G2B_MessageResponse, PositionSpeed',
      ],
      ['Not in Journey', 'SegmentProfile_SP_B_v1.0.xml', 'Skipped with status Invalid'],
    ]);
  });

  it('gives the error code of a reply that reports an error', async () => {
    await drop(
      [
        reply(
          'error.xml',
          '<G2B_MessageResponse result="ERROR"><G2B_Error errorCode="13"/></G2B_MessageResponse>',
        ),
        reply('no-code.xml', '<G2B_MessageResponse result="ERROR"/>'),
      ],
      dropzone(),
    );

    expect(notes()).toEqual([
      ['error.xml', 'The reply reports error 13'],
      ['no-code.xml', 'The reply reports an error'],
    ]);
  });

  it('lists a JourneyProfile that a later one of the same upload replaced last', async () => {
    const secondJourneyProfile = new File([await JP.text()], 'jp-2.xml');
    const secondTrainCharacteristics = new File(['<TrainCharacteristics/>'], 'tc-2.xml');

    await drop([JP, TC, secondJourneyProfile, secondTrainCharacteristics], dropzone());

    expect(rows().map(([status, , file]) => [status, file])).toEqual([
      ['In Journey', 'jp-2.xml'],
      ['In Journey', 'tc.xml'],
      ['In Journey', 'tc-2.xml'],
      ['Not in Journey', 'jp.xml'],
    ]);
    expect(rows().at(-1)).toEqual([
      'Not in Journey',
      'JourneyProfile',
      'jp.xml',
      'jp.xml',
      '',
      'Replaced by jp-2.xml of the same upload',
    ]);
  });

  it('names the Journey file that a new one replaced, says when its edits are lost, and notes a rename', async () => {
    const journeyProfile = new File(
      [
        '<JourneyProfile><SegmentProfileReference SP_ID="SP_T" SP_VersionMajor="1">' +
          '<TimingPointConstraints><TimingPointReference><TP_ID_Reference TP_ID="T1"/>' +
          '</TimingPointReference></TimingPointConstraints></SegmentProfileReference></JourneyProfile>',
      ],
      'jp.xml',
    );
    const timed = (fileName: string) =>
      new File(
        [
          '<SegmentProfile SP_ID="SP_T" SP_VersionMajor="1">' +
            '<SP_Points><TimingPoint TP_ID="T1" location="0"/></SP_Points></SegmentProfile>',
        ],
        fileName,
      );
    await drop([journeyProfile, timed('sp-t.xml'), SP_B], dropzone());
    store.setLocation('tp:T1', 5);

    await dropOnBar([
      timed('sp-t-again.xml'),
      new File([await JP.text()], 'jp-new.xml'),
      segmentProfile('SP_C', 'sp-b.xml'),
    ]);

    expect(notes()).toEqual([
      ['jp-new.xml', 'Replaces jp.xml'],
      ['sp-b.xml', ''],
      ['sp-t-again.xml', 'Replaces sp-t.xml, whose edits are lost'],
      ['sp-b_2.xml', 'Renamed from sp-b.xml, because another Journey file has that name'],
    ]);
  });

  it('replaces the drop zone with a bar that names the train and says that a drop adds files', async () => {
    expect(page.textContent).not.toContain('Journey files.');

    await drop([JP, SP_A, SP_B], dropzone());

    expect(dropzone()).toBeNull();
    expect(bar()?.textContent).toContain(
      'Train 719 with 3 Journey files. Drop files here to add them to the Journey.',
    );
  });

  it('keeps the drop zone when no file could be read', async () => {
    await drop([BROKEN], dropzone());

    expect(dropzone()).not.toBeNull();
    expect(rows()).toEqual([['Skipped', '', '', 'broken.xml', '', 'Not well-formed XML']]);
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

  function typeSelect(): HTMLElement & { value: string } {
    return page.querySelector<HTMLElement & { value: string }>('sbb-select')!;
  }

  function typeOptions(): string[] {
    return Array.from(page.querySelectorAll('sbb-select sbb-option'), (option) =>
      (option.textContent ?? '').trim(),
    );
  }

  async function chooseType(value: string): Promise<void> {
    const select = typeSelect();
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  it('puts the search first, then the attention chips, then a type select', async () => {
    await drop([TC], dropzone());

    const filters = page.querySelector('.filters')!;
    expect(
      Array.from(filters.children, (child) =>
        child.matches('sbb-form-field')
          ? child.querySelector('input, sbb-select')!.localName
          : child.localName,
      ),
    ).toEqual(['input', 'sbb-tag-group', 'sbb-select']);
  });

  it('counts the rows that need attention and shows only them on the chip', async () => {
    await drop([TC, SP_A, BROKEN, JP, SP_OTHER, SP_B], dropzone());

    expect(chips()).toEqual(['All 6', 'Needs attention 6']);

    chip('Needs attention').click();
    await fixture.whenStable();
    expect(fileNames()).toEqual([
      'broken.xml',
      'jp.xml',
      'sp-b.xml',
      'sp-a.xml',
      'sp-other.xml',
      'tc.xml',
    ]);
  });

  it('offers every Journey file type with its count in the type select and filters by it', async () => {
    const related = new File(['<RelatedTrainInformation/>'], 'rti.xml');
    const message = reply('reply.xml', '<RelatedTrainInformation/>');

    await drop([related, message, TC, SP_A, SP_B], dropzone());

    expect(typeOptions()).toEqual([
      'All types',
      'JourneyProfile (0)',
      'SegmentProfile (2)',
      'TrainCharacteristics (1)',
      'RelatedTrainInformation (2)',
      'G2B_EventPayload (0)',
    ]);

    await chooseType('RelatedTrainInformation');
    expect(fileNames()).toEqual(['rti.xml', 'reply.xml']);

    await chooseType('all');
    expect(fileNames()).toHaveLength(5);
  });

  it('counts a Skipped Journey file as needing attention', async () => {
    await drop([new File(['<JourneyProfile JP_Status="Invalid"/>'], 'jp.xml')], dropzone());

    expect(chips()[1]).toBe('Needs attention 1');
    expect(rows()).toEqual([
      ['Not in Journey', 'JourneyProfile', 'jp.xml', 'jp.xml', '', 'Skipped with status Invalid'],
    ]);
  });

  it('narrows the rows to the file and Source file names that contain the search', async () => {
    await drop(
      [JP, SP_A, SP_B, TC, reply('sp-reply.xml', '<RelatedTrainInformation/>')],
      dropzone(),
    );
    const search = page.querySelector<HTMLInputElement>('input[type="search"]');

    search!.value = 'SP-';
    search!.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(fileNames()).toEqual(['sp-b.xml', 'sp-a.xml', 'sp-reply.xml']);
    expect(page.textContent).toContain('3 of 5 files');
  });

  it('gives the shown files, the total files and the total size below the table', async () => {
    const large = new File(['<TrainCharacteristics/>'.padEnd(2048)], 'large.xml');

    await drop([large], dropzone());

    expect(page.textContent).toContain('1 of 1 file, 2.0 kB in total.');
  });

  it('adds the files dropped on the bar to the Journey and keeps the earlier rows', async () => {
    await drop([JP, SP_A], dropzone());

    await dropOnBar([TC]);

    expect(rows().map(([, , file]) => file)).toEqual(['jp.xml', 'sp-a.xml', 'tc.xml']);
    expect(bar()?.textContent).toContain('Train 719 with 3 Journey files.');
  });

  describe('clearing the Journey', () => {
    function dialog(): HTMLElement & { isOpen: boolean } {
      return page.querySelector('sbb-dialog')!;
    }

    async function askToClear(): Promise<void> {
      await drop([JP, SP_A], dropzone());
      page.querySelector<HTMLElement>('.bar sbb-secondary-button.clear')!.click();
      await vi.waitFor(() => expect(dialog().isOpen).toBe(true));
    }

    it('asks first and keeps the Journey on cancel', async () => {
      await askToClear();

      expect(page.querySelector('sbb-dialog-title')?.textContent?.trim()).toBe(
        'Clear the Journey?',
      );
      page.querySelector<HTMLElement>('sbb-dialog-actions sbb-secondary-button')!.click();
      await vi.waitFor(() => expect(dialog().isOpen).toBe(false));

      expect(store.journeyLoaded()).toBe(true);
    });

    it('empties the Journey and shows the drop zone once confirmed', async () => {
      await askToClear();

      page.querySelector<HTMLElement>('sbb-dialog-actions sbb-button')!.click();
      await vi.waitFor(() => expect(store.journeyLoaded()).toBe(false));
      await fixture.whenStable();

      expect(dropzone()).not.toBeNull();
      expect(rows()).toEqual([]);
    });
  });
});
