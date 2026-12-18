import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WorkspaceStore } from '../../data-access';
import type { ReviewProblem } from '../../domain';
import { JourneyReview } from './journey-review';

const JOURNEY_PROFILE = `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile>
  <SegmentProfileReference SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="Alpwil"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
</JourneyProfile>
`;

const SEGMENT_PROFILE = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="1000">
  <SP_Points>
    <TimingPoint TP_ID="Alpwil" location="0">
      <TAF_TAP_LocationReference>
        <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
        <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>
      </TAF_TAP_LocationReference>
    </TimingPoint>
  </SP_Points>
  <SP_Areas>
    <TAF_TAP_Location TAF_TAP_location_abbreviation="AW">
      <TAF_TAP_LocationIdent>
        <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
        <teltsi_LocationPrimaryCode>00001</teltsi_LocationPrimaryCode>
        <teltsi_PrimaryLocationName>Alpwil</teltsi_PrimaryLocationName>
      </TAF_TAP_LocationIdent>
    </TAF_TAP_Location>
  </SP_Areas>
</SegmentProfile>
`;

/** The line of `</TimingPoint>` in SEGMENT_PROFILE. */
const PROBLEM_LINE = 9;

const PROBLEM: ReviewProblem = {
  ruleId: 'schema-validation',
  severity: 'error',
  message: "Element 'SP_Bogus': This element is not expected.",
  hint: "Remove 'SP_Bogus'.",
  line: PROBLEM_LINE,
  path: '/SegmentProfile/SP_Points/SP_Bogus',
};

describe('JourneyReview', () => {
  let fixture: ComponentFixture<JourneyReview>;
  let page: HTMLElement;
  let store: WorkspaceStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JourneyReview],
      providers: [WorkspaceStore],
    }).compileComponents();
    store = TestBed.inject(WorkspaceStore);
    fixture = TestBed.createComponent(JourneyReview);
    page = fixture.nativeElement;
  });

  /** What the lint stub reports for the SegmentProfile. */
  let lintProblems: readonly ReviewProblem[];

  /**
   * Uploads a Journey file set and opens the step. Lint is the subject of its own tests, so it
   * reports `problems` for the SegmentProfile and nothing for the other files.
   */
  async function open(problems: readonly ReviewProblem[] = []): Promise<void> {
    lintProblems = problems;
    vi.spyOn(store, 'lintJourneyFileSet').mockImplementation(async () => {
      const byKey = new Map<string, readonly ReviewProblem[]>();
      for (const file of store.reviewFiles()) {
        byKey.set(file.key, file.fileName === 'SFERA_SP.xml' ? lintProblems : []);
      }
      return { byFile: byKey, journeyFileSetWide: [] };
    });
    await store.stageUpload([
      new File([JOURNEY_PROFILE], 'SFERA_JP.xml'),
      new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
    ]);
    await store.confirmUpload();
    fixture.componentRef.setInput('active', true);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(page.querySelector('sbb-status')).not.toBeNull();
      expect(page.querySelector('sbb-status[type="pending"]')).toBeNull();
    });
    await fixture.whenStable();
  }

  /** Renames Alpwil, which changes SFERA_SP.xml and no other file. */
  async function rename(): Promise<void> {
    store.setServicePointName('tp:SP_1/Alpwil', 'Alpwil Dorf');
    await fixture.whenStable();
  }

  const fileNames = () =>
    Array.from(page.querySelectorAll('app-review-file-list .name'), (name) =>
      name.textContent?.trim(),
    );
  const cards = () => page.querySelectorAll<HTMLElement>('app-review-file-list sbb-card-button');
  const fileName = () => page.querySelector('.detail .file-name')?.textContent?.trim();

  it('says that no Journey file set is loaded before an upload', async () => {
    fixture.componentRef.setInput('active', true);
    await fixture.whenStable();

    expect(page.textContent).toContain('No Journey is loaded.');
  });

  it('lists the files, and shows the diff of the one the user picks', async () => {
    await open();
    expect(fileNames()).toEqual(['SFERA_JP.xml', 'SFERA_SP.xml']);
    expect(page.querySelector('sbb-status')?.getAttribute('type')).toBe('success');

    await rename();
    expect(page.textContent).toContain('1 of 2 files changed.');
    // Changed files come before unchanged ones.
    expect(fileNames()).toEqual(['SFERA_SP.xml', 'SFERA_JP.xml']);
    expect(fileName()).toBe('SFERA_SP.xml');
    expect(page.querySelector('app-review-diff')?.textContent).toContain('Alpwil Dorf');

    cards()[1].click();
    await fixture.whenStable();
    expect(fileName()).toBe('SFERA_JP.xml');
  });

  it('narrows the list by the filter tags and the search', async () => {
    await open();
    await rename();

    page.querySelector<HTMLElement>('sbb-tag[value="changed"]')?.click();
    // The tag group reports the change after the tag has updated.
    await vi.waitFor(() => expect(fileNames()).toEqual(['SFERA_SP.xml']));

    page.querySelector<HTMLElement>('sbb-tag[value="all"]')?.click();
    await vi.waitFor(() => expect(fileNames()).toHaveLength(2));
    const search = page.querySelector<HTMLInputElement>('#review-search')!;
    search.value = 'jp';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fileNames()).toEqual(['SFERA_JP.xml']);
  });

  it('shows what lint reports after an edit, without leaving the step', async () => {
    await open();
    lintProblems = [PROBLEM];

    await rename();
    expect(page.querySelector('sbb-status')?.getAttribute('type')).toBe('pending');

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(page.querySelector('sbb-status')?.getAttribute('type')).toBe('error');
    });
  });

  it('shows a lint error and its hint right below the line, and exports without asking', async () => {
    await open([PROBLEM]);

    expect(page.querySelector('sbb-status')?.getAttribute('type')).toBe('error');
    expect(fileNames()[0]).toBe('SFERA_SP.xml');
    // The file card leads with the error count.
    expect(page.querySelector('app-review-file-list sbb-status')?.textContent).toContain('1 error');

    // The problem sits in the diff, directly after the line it belongs to.
    const row = page.querySelector('app-review-diff .row.problem');
    const annotation = row?.nextElementSibling;
    expect(row?.textContent).toContain('</TimingPoint>');
    expect(annotation?.classList).toContain('annotation');
    expect(annotation?.getAttribute('aria-label')).toBe(`Error on line ${PROBLEM_LINE}`);
    expect(annotation?.querySelector('.message')?.textContent).toContain('SP_Bogus');
    expect(annotation?.querySelector('.hint')?.textContent).toContain("Remove 'SP_Bogus'.");
    expect(annotation?.querySelector('.path')?.textContent).toContain('/SegmentProfile');

    const download = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    page.querySelector<HTMLElement>('.summary sbb-button')?.click();
    expect(download).toHaveBeenCalledTimes(1);
    expect((download.mock.contexts[0] as HTMLAnchorElement).download).toBe('SFERA_JP.zip');
    expect(page.querySelector('sbb-dialog')).toBeNull();
  });

  it('shows a warning as a warning', async () => {
    await open([{ ...PROBLEM, severity: 'warning', message: 'Check this.' }]);
    // Only errors rank a file first, so the user picks the file with the warning.
    cards()[1].click();
    await fixture.whenStable();

    const annotation = page.querySelector('app-review-diff .annotation');
    expect(annotation?.classList).toContain('warning');
    expect(annotation?.getAttribute('aria-label')).toBe(`Warning on line ${PROBLEM_LINE}`);
    expect(annotation?.querySelector('sbb-status')?.getAttribute('type')).toBe('warning');
  });
});
