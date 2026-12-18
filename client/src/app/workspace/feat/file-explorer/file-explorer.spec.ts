import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { WorkspaceStore } from '../../data-access';
import { FileExplorer } from './file-explorer';

const JP = new File(
  [
    `<JourneyProfile>
      <TrainIdentification/>
      <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0"/>
      <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0"/>
      <SegmentProfileReference SP_ID="SP_GONE" SP_VersionMajor="1" SP_VersionMinor="0"/>
    </JourneyProfile>`,
  ],
  'jp.xml',
);
/** SP_A has a Signal, so the tests can edit it through the store. */
const SP_A_TEXT = `<SegmentProfile SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="100">
  <SP_Zone><IM_ID>0085</IM_ID></SP_Zone>
  <SP_Points>
    <Signal><Signal_ID signal_ID_Physical="S1" location="1"/></Signal>
  </SP_Points>
</SegmentProfile>`;
const SP_A = new File([SP_A_TEXT], 'sp-a.xml');
const SP_B = segmentProfile('SP_B', 'sp-b.xml');
const SP_OTHER = segmentProfile('SP_OTHER', 'sp-other.xml');
const TC = new File(
  ['<TrainCharacteristics TC_ID="TC_1" TC_VersionMajor="1" TC_VersionMinor="0"/>'],
  'tc.xml',
);
const BROKEN = new File(['<SegmentProfile>'], 'broken.xml');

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

function text(element: Element | null | undefined): string {
  return element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

type Dialog = HTMLElement & { isOpen: boolean };

describe('FileExplorer', () => {
  let fixture: ComponentFixture<FileExplorer>;
  let page: HTMLElement;
  let store: WorkspaceStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FileExplorer],
      providers: [WorkspaceStore],
    }).compileComponents();
    fixture = TestBed.createComponent(FileExplorer);
    page = fixture.nativeElement;
    store = TestBed.inject(WorkspaceStore);
    await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  /** The Lyne button inside `scope` with exactly this label. */
  function button(label: string, scope: ParentNode = page): HTMLElement & { disabled: boolean } {
    const found = Array.from(
      scope.querySelectorAll<HTMLElement & { disabled: boolean }>(
        'sbb-button, sbb-secondary-button, sbb-transparent-button',
      ),
    ).find((candidate) => text(candidate) === label);
    if (!found) {
      throw new Error(`No button "${label}"`);
    }
    return found;
  }

  async function click(element: HTMLElement): Promise<void> {
    element.click();
    await fixture.whenStable();
  }

  function dialog(title: string): Dialog {
    const found = Array.from(page.querySelectorAll<Dialog>('sbb-dialog')).find((candidate) =>
      text(candidate.querySelector('sbb-dialog-title')).includes(title),
    );
    if (!found) {
      throw new Error(`No dialog "${title}"`);
    }
    return found;
  }

  async function opened(title: string): Promise<Dialog> {
    await vi.waitFor(() => expect(dialog(title).isOpen).toBe(true));
    return dialog(title);
  }

  async function closed(title: string): Promise<void> {
    await vi.waitFor(() => expect(dialog(title).isOpen).toBe(false));
    await fixture.whenStable();
  }

  /** Picks the files in the file picker, which stages them as one upload. */
  async function pick(files: readonly File[]): Promise<void> {
    const stageUpload = vi.spyOn(store, 'stageUpload');
    const transfer = new DataTransfer();
    files.forEach((file) => transfer.items.add(file));
    const picker = page.querySelector<HTMLInputElement>('input[type=file]')!;
    picker.files = transfer.files;
    picker.dispatchEvent(new Event('change'));
    await stageUpload.mock.results.at(-1)?.value;
    stageUpload.mockRestore();
    await fixture.whenStable();
  }

  function confirmButton(): HTMLElement & { disabled: boolean } {
    return page.querySelector<HTMLElement & { disabled: boolean }>(
      'app-upload-preview .actions sbb-button',
    )!;
  }

  /**
   * Confirms the staged upload and waits until the Journey file set has it and lint has checked it.
   */
  async function confirm(): Promise<void> {
    const confirmUpload = vi.spyOn(store, 'confirmUpload');
    confirmButton().click();
    await confirmUpload.mock.results.at(-1)?.value;
    confirmUpload.mockRestore();
    await closed('Upload files');
  }

  async function upload(files: readonly File[]): Promise<void> {
    await pick(files);
    await confirm();
  }

  /** Each row of the UploadPreview as file, type and what happens. */
  function previewRows(): string[][] {
    return Array.from(page.querySelectorAll('app-upload-preview tbody tr'), (row) => {
      const [file, type, , effect] = Array.from(row.querySelectorAll('td'), text);
      return [file, type, effect];
    });
  }

  /** Each group of the list as its label with its count, and the names of its rows. */
  function groups(): [string, string[]][] {
    return Array.from(page.querySelectorAll('app-journey-file-list details'), (group) => [
      text(group.querySelector('summary')),
      Array.from(group.querySelectorAll('.name'), text),
    ]);
  }

  function group(label: string): HTMLDetailsElement {
    const found = Array.from(
      page.querySelectorAll<HTMLDetailsElement>('app-journey-file-list details'),
    ).find((candidate) => text(candidate.querySelector('summary')).startsWith(label));
    if (!found) {
      throw new Error(`No group "${label}"`);
    }
    return found;
  }

  function row(fileName: string): HTMLButtonElement {
    const found = Array.from(
      page.querySelectorAll<HTMLButtonElement>('app-journey-file-list button.row'),
    ).find((candidate) => text(candidate.querySelector('.name')) === fileName);
    if (!found) {
      throw new Error(`No row "${fileName}"`);
    }
    return found;
  }

  function details(): HTMLElement | null {
    return page.querySelector('app-journey-file-details');
  }

  async function type(selector: string, value: string): Promise<void> {
    const input = page.querySelector<HTMLInputElement>(selector);
    if (!input) {
      throw new Error(`No input ${selector}`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  function fileNames(): string[] {
    return store.journeyFiles().map((file) => file.fileName);
  }

  describe('on an empty Journey file set', () => {
    it('offers to edit an existing Journey file set above or to create a new Journey file set below, and no toolbar', () => {
      expect(Array.from(page.querySelectorAll('.start h2'), text)).toEqual([
        'Edit an existing Journey',
        'Create a new Journey',
      ]);
      expect(text(page.querySelector('.start .drop h2'))).toBe('Edit an existing Journey');
      expect(text(page.querySelector('.start .or + header h2'))).toBe('Create a new Journey');
      expect(button('Choose files')).toBeTruthy();
      expect(button('Create a Journey')).toBeTruthy();
      expect(page.querySelector('app-explorer-toolbar')).toBeNull();
    });

    it('states the files that it imports in a popover of the information button', () => {
      const information = page.querySelector<HTMLElement>(
        '.drop sbb-mini-button[aria-label="Which files you can import"]',
      )!;
      const popover = page.querySelector<HTMLElement & { trigger: HTMLElement }>(
        '.drop sbb-popover',
      )!;

      expect(popover.trigger).toBe(information);
      expect(Array.from(popover.querySelectorAll('li'), text)).toEqual([
        'A file with a single JourneyProfile, SegmentProfile, TrainCharacteristics, RelatedTrainInformation or G2B_EventPayload.',
        'A SFERA_G2B_ReplyMessage or a SFERA_G2B_EventMessage.',
      ]);
    });

    it('opens the file picker from "Choose files"', async () => {
      const picker = page.querySelector<HTMLInputElement>('input[type=file]')!;
      const open = vi.spyOn(picker, 'click').mockImplementation(() => undefined);

      await click(button('Choose files'));

      expect(open).toHaveBeenCalledOnce();
    });

    it('takes files dropped anywhere on the FileExplorer into the UploadPreview', async () => {
      const stageUpload = vi.spyOn(store, 'stageUpload');
      const transfer = new DataTransfer();
      transfer.items.add(SP_A);

      page
        .querySelector('.start')!
        .dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }));
      await stageUpload.mock.results[0]?.value;
      await fixture.whenStable();

      await opened('Upload files');
      expect(previewRows()).toEqual([['sp-a.xml', 'SegmentProfile', 'New.']]);
      expect(fileNames()).toEqual([]);
    });
  });

  describe('the list of JourneyFiles', () => {
    it('groups the files by type in the order of the JourneyFile roots, with the count of each group', async () => {
      await upload([TC, SP_A, reply('event.xml', '<RelatedTrainInformation/>'), JP, SP_B]);

      expect(groups()).toEqual([
        ['Missing SegmentProfiles 1', ['SP_GONE']],
        [expect.stringMatching(/^JourneyProfile 1\b/), ['jp.xml']],
        [expect.stringMatching(/^SegmentProfiles 2\b/), ['sp-a.xml', 'sp-b.xml']],
        [expect.stringMatching(/^TrainCharacteristics 1\b/), ['tc.xml']],
        [expect.stringMatching(/^RelatedTrainInformation 1\b/), ['event.xml']],
      ]);
      expect(page.querySelector('app-explorer-toolbar')).not.toBeNull();
    });

    it('shows what lint counts on a file, and how many files of a group have problems', async () => {
      await upload([JP, SP_A, SP_B, SP_OTHER]);

      // Lint reports the reference to SP_GONE on the JourneyProfile.
      expect(text(row('jp.xml').querySelector('.problems'))).toMatch(/^\d+ errors?/);
      expect(text(group('JourneyProfile').querySelector('summary'))).toBe(
        'JourneyProfile 1 1 with problems',
      );
      // No reference names SP_OTHER, which is a warning.
      expect(text(row('sp-other.xml').querySelector('.problems'))).toContain('1 warning');
    });

    it('gives the full name of a file as the tooltip of its row', async () => {
      await upload([SP_A]);

      expect(row('sp-a.xml').title).toBe('sp-a.xml');
    });

    it('starts a group with more than 10 files collapsed and the others open', async () => {
      await upload([
        ...Array.from({ length: 11 }, (_, index) =>
          segmentProfile(`SP_${index}`, `sp-${index}.xml`),
        ),
        TC,
      ]);

      expect(group('SegmentProfiles').open).toBe(false);
      expect(text(group('SegmentProfiles').querySelector('.count'))).toBe('11');
      expect(group('TrainCharacteristics').open).toBe(true);
    });

    it('marks every group with a chevron that tells it opens and closes', async () => {
      await upload([JP, SP_A]);

      expect(
        Array.from(page.querySelectorAll('app-journey-file-list details')).every(
          (group) => group.querySelector('summary .chevron') !== null,
        ),
      ).toBe(true);
    });

    it('starts a group with 10 files open', async () => {
      await upload(
        Array.from({ length: 10 }, (_, index) => segmentProfile(`SP_${index}`, `sp-${index}.xml`)),
      );

      expect(group('SegmentProfiles').open).toBe(true);
    });

    it('narrows the list to the matches of a search and opens the collapsed groups that hold one', async () => {
      await upload([
        ...Array.from({ length: 11 }, (_, index) =>
          segmentProfile(`SP_${index}`, `sp-${index}.xml`),
        ),
        TC,
      ]);

      await type('#file-search', 'SP-1');

      expect(groups()).toEqual([[expect.any(String), ['sp-1.xml', 'sp-10.xml']]]);
      expect(group('SegmentProfiles').open).toBe(true);
    });

    it('matches the name of the SourceFile too', async () => {
      await upload([reply('message.xml', SP_A_TEXT), SP_B]);

      await type('#file-search', 'message');

      expect(groups()).toEqual([[expect.any(String), ['SegmentProfile_SP_A_v1.0.xml']]]);
    });

    it('says when no file matches the search', async () => {
      await upload([SP_A]);
      expect(page.textContent).not.toContain('No Journey file matches the search.');

      await type('#file-search', 'nothing like this');

      expect(groups()).toEqual([]);
      expect(page.textContent).toContain('No Journey file matches the search.');
    });
  });

  describe('missing files and warnings', () => {
    it('lists a SegmentProfileReference without a JourneyFile as a missing SegmentProfile, and creates it with the versions of the reference', async () => {
      await upload([JP, SP_A, SP_B]);

      await click(button('Create it', group('Missing SegmentProfiles')));
      const form = (await opened('Add Journey files')).querySelector('app-add-journey-files-form')!;

      expect(page.querySelector<HTMLInputElement>('#new-sp-id-0')?.value).toBe('SP_GONE');
      expect(text(form.querySelector('.segment .note'))).toBe('Version 1.0');
      expect(Array.from(form.querySelectorAll('.names li'), text)).toEqual(['SP_GONE_v1.0.xml']);

      await type('#new-sp-length-0', '750');
      await click(button('Create 1 file', form));
      await closed('Add Journey files');

      expect(fileNames()).toEqual(['jp.xml', 'sp-a.xml', 'sp-b.xml', 'SP_GONE_v1.0.xml']);
      expect(groups().map(([label]) => label)).not.toContain('Missing SegmentProfiles 1');
    });

    it('shows the warning of lint about a missing JourneyProfile above the list, with an action that creates one', async () => {
      await upload([SP_A]);

      const warning = page.querySelector('.warnings li')!;
      expect(text(warning)).toContain('The Journey has no JourneyProfile.');

      await click(button('Create it', warning));
      const form = (await opened('Add Journey files')).querySelector('app-add-journey-files-form')!;

      expect(
        Array.from(
          form.querySelectorAll<HTMLElement & { checked: boolean }>('sbb-checkbox'),
          (checkbox) => [text(checkbox), checkbox.checked],
        ),
      ).toEqual([
        ['JourneyProfile', true],
        ['TrainCharacteristics', false],
      ]);
    });

    it('shows no warning about a JourneyProfile once the Journey file set has one', async () => {
      await upload([JP, SP_A]);

      expect(page.textContent).not.toContain('The Journey has no JourneyProfile.');
    });
  });

  describe('the details of a file', () => {
    beforeEach(() => upload([JP, SP_A, SP_B]));

    it('opens next to the list with the name, the type, the SourceFile and the XML as exported now', async () => {
      expect(details()).toBeNull();
      expect(page.querySelector('.body')?.classList).not.toContain('split');

      await click(row('sp-a.xml'));

      expect(page.querySelector('.body')?.classList).toContain('split');
      expect(text(details()?.querySelector('h2'))).toBe('sp-a.xml');
      expect(Array.from(details()!.querySelectorAll('dt, dd'), text)).toEqual([
        'Type',
        'SegmentProfile',
        'Source file',
        'sp-a.xml',
      ]);
      expect(details()?.querySelector('pre')?.textContent).toBe(store.journeyFileText('sp-a.xml'));
      expect(row('sp-a.xml').getAttribute('aria-pressed')).toBe('true');

      store.setSignalName('sig:SP_A/S1', 'B12');
      await fixture.whenStable();

      expect(details()?.querySelector('pre')?.textContent).toContain('visualIdentifier="B12"');
    });

    it('lists every problem that lint reports on the file, with its line and its hint', async () => {
      await click(row('jp.xml'));

      const problems = Array.from(details()!.querySelectorAll('ul li'), text);
      expect(problems.length).toBeGreaterThan(0);
      expect(problems.length).toBe(store.lint().problems?.get('jp.xml')?.length);
      expect(problems.some((problem) => /^Line 5: .*SP_GONE/.test(problem))).toBe(true);
      expect(details()?.querySelector('.hint')?.textContent?.trim()).toBeTruthy();
    });

    it('closes on a second click on the selected file', async () => {
      await click(row('sp-a.xml'));

      await click(row('sp-a.xml'));

      expect(details()).toBeNull();
    });

    it('moves to another file on a click on it', async () => {
      await click(row('sp-a.xml'));

      await click(row('sp-b.xml'));

      expect(text(details()?.querySelector('h2'))).toBe('sp-b.xml');
    });

    it('closes on the close button at its top', async () => {
      await click(row('sp-a.xml'));

      await click(details()!.querySelector<HTMLElement>('[aria-label="Close the details"]')!);

      expect(details()).toBeNull();
      expect(page.querySelector('.body')?.classList).not.toContain('split');
    });

    it('reaches down to the lower edge of the window, with only its XML scrolling', async () => {
      await click(row('jp.xml'));
      await fixture.whenStable();

      const bottom = details()!.getBoundingClientRect().bottom;
      expect(bottom).toBeLessThanOrEqual(window.innerHeight);
      expect(bottom).toBeGreaterThan(window.innerHeight - 60);
      expect(getComputedStyle(details()!).overflowY).not.toBe('auto');
      expect(getComputedStyle(details()!.querySelector('pre')!).overflowY).toBe('auto');
    });

    it('keeps the file title in place while the XML scrolls', async () => {
      await click(row('jp.xml'));
      await fixture.whenStable();

      const headerTop = details()!.querySelector('header')!.getBoundingClientRect().top;

      details()!.querySelector('pre')!.scrollTop = 500;

      expect(details()!.querySelector('header')!.getBoundingClientRect().top).toBe(headerTop);
    });

    it('closes on Escape', async () => {
      await click(row('sp-a.xml'));

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();

      expect(details()).toBeNull();
    });

    it('stays open when Escape closes a dialog', async () => {
      await click(row('sp-a.xml'));
      await click(button('Clear Journey'));
      const clearDialog = await opened('Clear the Journey?');

      clearDialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();

      expect(details()).not.toBeNull();
    });

    it('stays open on Escape while a dialog is open, wherever the focus is', async () => {
      await click(row('sp-a.xml'));
      await click(button('Clear Journey'));
      await opened('Clear the Journey?');

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();

      expect(details()).not.toBeNull();
    });

    it('closes when the selected file leaves the Journey file set, and names the replaced file with its edits on the new one', async () => {
      store.setSignalName('sig:SP_A/S1', 'B12');
      await click(row('sp-a.xml'));

      await upload([new File([SP_A_TEXT], 'sp-a-again.xml')]);

      expect(details()).toBeNull();

      await click(row('sp-a-again.xml'));

      expect(Array.from(details()!.querySelectorAll('dt, dd'), text).slice(-2)).toEqual([
        'Replaced',
        'sp-a.xml, which had edits',
      ]);
    });
  });

  describe('uploading', () => {
    it('opens the file picker from "Upload more files"', async () => {
      await upload([SP_A]);
      const picker = page.querySelector<HTMLInputElement>('input[type=file]')!;
      const open = vi.spyOn(picker, 'click').mockImplementation(() => undefined);

      await click(button('Upload more files'));

      expect(open).toHaveBeenCalledOnce();
    });

    describe('with one file of each effect', () => {
      beforeEach(async () => {
        await upload([JP, SP_A, TC]);
        store.setSignalName('sig:SP_A/S1', 'B12');
        await pick([
          SP_OTHER,
          new File([await TC.text()], 'tc-again.xml'),
          BROKEN,
          new File([SP_A_TEXT], 'sp-a-again.xml'),
        ]);
        await opened('Upload files');
      });

      it('lists what each file would do, lost edits and skipped files first, before anything enters the Journey file set', () => {
        expect(previewRows()).toEqual([
          [
            'sp-a-again.xml',
            'SegmentProfile',
            'Replaces sp-a.xml. Your edits to that file are lost.',
          ],
          ['broken.xml', '', 'Skipped. It is not well-formed XML.'],
          ['tc-again.xml', 'TrainCharacteristics', 'Replaces tc.xml.'],
          ['sp-other.xml', 'SegmentProfile', 'New.'],
        ]);
        expect(page.querySelector('app-upload-preview .effect')?.classList).toContain('lost');
        expect(fileNames()).toEqual(['jp.xml', 'sp-a.xml', 'tc.xml']);
      });

      it('counts the new, replacing and skipped files above the rows, and the entering files on the confirm button', () => {
        expect(Array.from(page.querySelectorAll('app-upload-preview .counts li'), text)).toEqual([
          '1 new',
          '1 replace a Journey file',
          '1 replace a Journey file you edited',
          '1 skipped',
        ]);
        expect(text(confirmButton())).toBe('Add 3 files to the Journey');
      });

      it('removes a file from the upload, so that the JourneyFile it would replace stays', async () => {
        await click(
          page.querySelector<HTMLElement>('[aria-label="Remove sp-a-again.xml from this upload"]')!,
        );

        expect(previewRows().map(([file]) => file)).toEqual([
          'broken.xml',
          'tc-again.xml',
          'sp-other.xml',
        ]);
        expect(text(confirmButton())).toBe('Add 2 files to the Journey');

        await confirm();

        expect(fileNames()).toEqual(['jp.xml', 'sp-a.xml', 'tc-again.xml', 'sp-other.xml']);
        expect(store.reviewFiles()[1].changed).toBe(true);
      });

      it('adds the files to the Journey file set on confirm, and leaves no row for the skipped file', async () => {
        await confirm();

        expect(fileNames()).toEqual(['jp.xml', 'sp-a-again.xml', 'tc-again.xml', 'sp-other.xml']);
        expect(groups().flatMap(([, names]) => names)).toEqual([
          'SP_B',
          'SP_GONE',
          'jp.xml',
          'sp-a-again.xml',
          'sp-other.xml',
          'tc-again.xml',
        ]);
        expect(page.querySelector('app-upload-preview')).toBeNull();
      });

      it('keeps the Journey file set as it was on cancel', async () => {
        await click(button('Cancel', page.querySelector('app-upload-preview')!));
        await closed('Upload files');

        expect(fileNames()).toEqual(['jp.xml', 'sp-a.xml', 'tc.xml']);
        expect(store.uploadPreview()).toBeUndefined();
        expect(store.reviewFiles()[1].changed).toBe(true);
      });
    });

    it('shows the UploadPreview of files that arrive while the last preview closes', async () => {
      await pick([SP_A]);
      await opened('Upload files');

      confirmButton().click();
      // The dialog starts to close. The files arrive before it has closed.
      TestBed.tick();
      await store.stageUpload([SP_B]);
      await fixture.whenStable();

      await vi.waitFor(() => {
        expect(dialog('Upload files').isOpen).toBe(true);
        expect(previewRows()).toEqual([['sp-b.xml', 'SegmentProfile', 'New.']]);
      });
      expect(fileNames()).toEqual(['sp-a.xml']);
    });

    it('disables the confirm button when no file would enter the Journey file set', async () => {
      await pick([BROKEN]);
      await opened('Upload files');

      expect(text(confirmButton())).toBe('Add 0 files to the Journey');
      expect(confirmButton().disabled).toBe(true);
    });

    it('says when a file enters under another name, and which SourceFile a row belongs to', async () => {
      await upload([SP_A]);

      await pick([reply('sp-a.xml', '<RelatedTrainInformation/>', '<PositionSpeed/>')]);

      expect(previewRows()).toEqual([
        [
          'sp-a_2.xml from sp-a.xml',
          'RelatedTrainInformation',
          'New. It enters as sp-a_2.xml, because another Journey file has the name sp-a.xml. ' +
            'The message dropped PositionSpeed.',
        ],
      ]);
    });

    it('warns about a message whose SFERA version has another major number', async () => {
      await pick([
        new File(
          [
            '<SFERA_G2B_ReplyMessage><MessageHeader SFERA_version="3.00"/><G2B_ReplyPayload>' +
              SP_A_TEXT +
              '</G2B_ReplyPayload></SFERA_G2B_ReplyMessage>',
          ],
          'old.xml',
        ),
      ]);

      expect(previewRows()[0][2]).toBe(
        'New. The message states SFERA version 3.00. Sfera Explorer follows SFERA 4.00. ' +
          'A version with another major number is not compatible.',
      );
    });
  });

  describe('creating files', () => {
    function form(): Element {
      return page.querySelector('app-add-journey-files-form')!;
    }

    function names(): string[] {
      return Array.from(form().querySelectorAll('.names li'), text);
    }

    function createButton(): HTMLElement & { disabled: boolean } {
      return form().querySelector<HTMLElement & { disabled: boolean }>('.actions sbb-button')!;
    }

    it('creates a new Journey file set with a JourneyProfile and a TrainCharacteristics preselected', async () => {
      await click(button('Create a Journey'));
      await opened('New Journey');

      expect(names()).toEqual([
        expect.stringMatching(/^JP_[A-Za-z0-9]{20}_v0\.0\.xml$/),
        expect.stringMatching(/^TC_[A-Za-z0-9]{20}_v0\.0\.xml$/),
      ]);
      // The Journey file set has no file to suggest the TC_RU_ID from, so it is empty and required.
      expect(page.querySelector<HTMLInputElement>('#new-ru-id')?.value).toBe('');
      expect(createButton().disabled).toBe(true);

      await type('#new-ru-id', '1285');
      expect(text(createButton())).toBe('Create 2 files');
      const announced = names();
      await click(createButton());
      await closed('New Journey');

      expect(fileNames()).toEqual(announced);
      expect(store.reviewFiles().map((file) => file.changed)).toEqual([true, true]);
      expect(groups().map(([, rows]) => rows)).toEqual([[announced[0]], [announced[1]]]);
    });

    it('adds any number of SegmentProfiles, each with a suggested SP_ID and a required SP_Length', async () => {
      await click(button('Create a Journey'));
      await opened('New Journey');
      await type('#new-ru-id', '1285');

      await click(button('Add a SegmentProfile', form()));
      await click(button('Add a SegmentProfile', form()));

      const suggested = page.querySelector<HTMLInputElement>('#new-sp-id-1')!.value;
      expect(suggested).toMatch(/^SP_[A-Za-z0-9]{20}$/);
      expect(page.querySelector<HTMLInputElement>('#new-im-id')?.value).toBe('');
      expect(createButton().disabled).toBe(true);

      await type('#new-sp-id-0', 'SP_FIRST');
      await type('#new-sp-length-0', '1200');
      await type('#new-sp-length-1', '300');
      expect(createButton().disabled).toBe(true);
      await type('#new-im-id', '0085');

      expect(names().slice(1, 3)).toEqual(['SP_FIRST_v0.0.xml', `${suggested}_v0.0.xml`]);
      expect(text(createButton())).toBe('Create 4 files');

      await click(createButton());
      await closed('New Journey');

      expect(fileNames().slice(1, 3)).toEqual(['SP_FIRST_v0.0.xml', `${suggested}_v0.0.xml`]);
      expect(store.missingSegmentProfiles()).toEqual([]);
      expect(store.journeyFileText('SP_FIRST_v0.0.xml')).toContain('SP_Length="1200"');
    });

    it('removes a SegmentProfile from the form', async () => {
      await click(button('Create a Journey'));
      await opened('New Journey');
      await click(button('Add a SegmentProfile', form()));
      await type('#new-sp-id-0', 'SP_FIRST');

      await click(
        form().querySelector<HTMLElement>('[aria-label="Remove SegmentProfile SP_FIRST"]')!,
      );

      expect(page.querySelector('#new-sp-id-0')).toBeNull();
      expect(names()).toHaveLength(2);
    });

    it('offers no JourneyProfile and no TrainCharacteristics once the Journey file set has them, and suggests the IM_ID of its files', async () => {
      await upload([JP, SP_A, TC]);

      await click(button('Create more files'));
      await opened('Add Journey files');

      expect(form().querySelector('sbb-checkbox')).toBeNull();
      expect(text(form())).toContain('The Journey has a JourneyProfile, and it holds one.');
      expect(text(form())).toContain('The Journey has a TrainCharacteristics.');
      expect(createButton().disabled).toBe(true);

      await click(button('Add a SegmentProfile', form()));

      expect(page.querySelector<HTMLInputElement>('#new-im-id')?.value).toBe('0085');
      expect(page.querySelector('#new-ru-id')).toBeNull();
      expect(text(form())).toContain('The JourneyProfile gets a reference to each at its end.');
    });

    it('refuses an SP_ID and version that a SegmentProfile of the Journey file set has, and keeps the flow open', async () => {
      store.createJourneyFiles({
        segmentProfiles: [{ spId: 'SP_TAKEN', versionMajor: '0', versionMinor: '0', length: '5' }],
        imId: '0085',
        ruId: '',
      });
      await fixture.whenStable();
      await click(button('Create more files'));
      await opened('Add Journey files');
      await click(button('Add a SegmentProfile', form()));
      await type('#new-sp-id-0', 'SP_TAKEN');
      await type('#new-sp-length-0', '10');

      await click(createButton());

      expect(text(form().querySelector('[role=alert]'))).toContain(
        'A SegmentProfile with the SP_ID SP_TAKEN and this version already exists.',
      );
      expect(dialog('Add Journey files').isOpen).toBe(true);
      expect(fileNames()).toEqual(['SP_TAKEN_v0.0.xml']);

      await type('#new-sp-id-0', 'SP_FREE');

      expect(form().querySelector('[role=alert]')).toBeNull();
    });

    it('creates nothing on cancel', async () => {
      await click(button('Create a Journey'));
      await opened('New Journey');
      await type('#new-ru-id', '1285');

      await click(button('Cancel', form()));
      await closed('New Journey');

      expect(fileNames()).toEqual([]);
      expect(page.querySelector('app-add-journey-files-form')).toBeNull();
    });
  });

  describe('clearing the Journey file set', () => {
    beforeEach(() => upload([JP, SP_A]));

    it('offers the clear as a tertiary button, and marks only its confirmation as destructive', async () => {
      expect(button('Clear Journey').localName).toBe('sbb-transparent-button');
      expect(button('Clear Journey').classList).not.toContain('destructive');

      await click(button('Clear Journey'));
      const clearDialog = await opened('Clear the Journey?');

      expect(button('Clear', clearDialog).classList).toContain('destructive');
    });

    it('asks first and keeps the Journey file set on cancel', async () => {
      await click(button('Clear Journey'));
      const clearDialog = await opened('Clear the Journey?');

      await click(button('Cancel', clearDialog));
      await closed('Clear the Journey?');

      expect(fileNames()).toEqual(['jp.xml', 'sp-a.xml']);
    });

    it('empties the Journey file set once confirmed and shows the two ways to start', async () => {
      await click(button('Clear Journey'));
      const clearDialog = await opened('Clear the Journey?');

      await click(button('Clear', clearDialog));
      await vi.waitFor(() => expect(store.journeyFileSetLoaded()).toBe(false));
      await fixture.whenStable();

      expect(fileNames()).toEqual([]);
      expect(Array.from(page.querySelectorAll('.start h2'), text)).toEqual([
        'Edit an existing Journey',
        'Create a new Journey',
      ]);
    });
  });
});
