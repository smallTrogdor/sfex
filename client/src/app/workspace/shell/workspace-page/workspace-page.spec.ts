import { ComponentFixture, TestBed } from '@angular/core/testing';
import { page as browser } from 'vitest/browser';
import { WorkspaceStore } from '../../data-access';
import { WorkspacePage } from './workspace-page';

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
    <Signal>
      <Signal_ID signal_ID_Physical="S1" location="400"/>
      <SignalFunction>block</SignalFunction>
      <SignalPhysicalCharacteristics visualIdentifier="B400"/>
    </Signal>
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
  <SP_ContextInformation>
    <KilometreReferencePoint location="0"><KM_Reference kmRef="12.4"/></KilometreReferencePoint>
    <KilometreReferencePoint location="400"><KM_Reference kmRef="12.8123"/></KilometreReferencePoint>
    <KilometreReferencePoint location="400"><KM_Reference kmRef="30"/></KilometreReferencePoint>
  </SP_ContextInformation>
</SegmentProfile>
`;

/** A Journey of four SegmentProfileReferences: two with JourneyPoints, one not uploaded, one empty. */
const SEGMENTED_JOURNEY_PROFILE = `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile>
  <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="Alpwil"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="SP_GONE" SP_VersionMajor="1" SP_VersionMinor="0"/>
  <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="Bachtal"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0"/>
</JourneyProfile>
`;

const SEGMENT_PROFILE_A = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="250000" SP_Name="Alpwil - Bachtal">
  <SP_Points>
    <TimingPoint TP_ID="Alpwil" location="0"/>
    <Signal>
      <Signal_ID signal_ID_Physical="S1" location="400"/>
      <SignalPhysicalCharacteristics visualIdentifier="B400"/>
    </Signal>
  </SP_Points>
</SegmentProfile>
`;

const SEGMENT_PROFILE_B = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="1000" SP_Name="Bachtal - Chilchberg">
  <SP_Points>
    <TimingPoint TP_ID="Bachtal" location="500"/>
  </SP_Points>
</SegmentProfile>
`;

const SEGMENT_PROFILE_EMPTY = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="300" SP_Name="Chilchberg - Dorfmatt"/>
`;

/**
 * A Journey with every kind of Row: ServicePoints with stop, skip, pass, a value the client does
 * not know and no instruction, and Signals with three functions, without a function and without a
 * SignalName.
 */
const ROWS_JOURNEY_PROFILE = `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile>
  <SegmentProfileReference SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_STOP"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints TP_StopSkipPass="Skipped_Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_SKIP"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints TP_StopSkipPass="Passing_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_PASS"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints>
      <TimingPointReference><TP_ID_Reference TP_ID="TP_NONE"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints TP_StopSkipPass="Shunting_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_OTHER"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
</JourneyProfile>
`;

function rowsTimingPoint(timingPointId: string, location: number, code: string): string {
  return `<TimingPoint TP_ID="${timingPointId}" location="${location}">
      <TAF_TAP_LocationReference>
        <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
        <teltsi_LocationPrimaryCode>${code}</teltsi_LocationPrimaryCode>
      </TAF_TAP_LocationReference>
    </TimingPoint>`;
}

function rowsTafTapLocation(code: string, name?: string, abbreviation?: string): string {
  return `<TAF_TAP_Location${abbreviation ? ` TAF_TAP_location_abbreviation="${abbreviation}"` : ''}>
      <TAF_TAP_LocationIdent>
        <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
        <teltsi_LocationPrimaryCode>${code}</teltsi_LocationPrimaryCode>
        ${name ? `<teltsi_PrimaryLocationName>${name}</teltsi_PrimaryLocationName>` : ''}
      </TAF_TAP_LocationIdent>
    </TAF_TAP_Location>`;
}

const ROWS_SEGMENT_PROFILE = `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="1000">
  <SP_Points>
    ${rowsTimingPoint('TP_STOP', 0, '00001')}
    ${rowsTimingPoint('TP_SKIP', 200, '00002')}
    ${rowsTimingPoint('TP_PASS', 400, '00003')}
    ${rowsTimingPoint('TP_NONE', 600, '00004')}
    <TimingPoint TP_ID="TP_OTHER" location="800"/>
    <Signal>
      <Signal_ID signal_ID_Physical="S1" location="100"/>
      <SignalFunction>entry</SignalFunction>
      <SignalFunction>block</SignalFunction>
      <SignalFunction>advance</SignalFunction>
      <SignalPhysicalCharacteristics visualIdentifier="A100"/>
    </Signal>
    <Signal>
      <Signal_ID signal_ID_Physical="S2" location="300"/>
      <SignalPhysicalCharacteristics visualIdentifier="B300"/>
    </Signal>
    <Signal>
      <Signal_ID signal_ID_Physical="S3" location="500"/>
      <SignalFunction>exit</SignalFunction>
    </Signal>
  </SP_Points>
  <SP_Areas>
    ${rowsTafTapLocation('00001', 'Alpwil', 'AW')}
    ${rowsTafTapLocation('00002', 'Bachtal')}
    ${rowsTafTapLocation('00003', undefined, 'CH')}
    ${rowsTafTapLocation('00004', 'Dorfmatt', 'DM')}
  </SP_Areas>
</SegmentProfile>
`;

/** `buttons` and `detail` keep Angular CDK from taking the event for a screen reader's. */
function dispatchMouse(target: EventTarget, type: string, x: number, y: number): void {
  target.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      buttons: 1,
      detail: 1,
    }),
  );
}

/** The non-blank text nodes of an element, in document order. */
function texts(element: Element): string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const result: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.replace(/\s+/g, ' ').trim();
    if (text) {
      result.push(text);
    }
  }
  return result;
}

describe('WorkspacePage', () => {
  let fixture: ComponentFixture<WorkspacePage>;
  let page: HTMLElement;

  beforeEach(async () => {
    // Sfera Explorer supports desktop browsers only (client ADR 0002). In a narrower window, Lyne
    // closes the sidebar of the JourneyView on its own.
    await browser.viewport(1440, 900);
    await TestBed.configureTestingModule({
      imports: [WorkspacePage],
    }).compileComponents();

    fixture = TestBed.createComponent(WorkspacePage);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  function entries(): HTMLElement[] {
    return Array.from(page.querySelectorAll<HTMLElement>('sbb-icon-sidebar-button'));
  }

  /** The label of the entry that the sidebar marks as the current view. */
  function currentEntry(): (string | null)[] {
    return entries()
      .filter(
        (entry) =>
          entry.getAttribute('aria-current') === 'page' && entry.classList.contains('sbb-active'),
      )
      .map((entry) => entry.getAttribute('aria-label'));
  }

  /**
   * The labels of the views that the shell shows. The others stay mounted and hidden, the
   * FileExplorer off stage.
   */
  function shownViews(): (string | null)[] {
    return Array.from(page.querySelectorAll<HTMLElement>('main > section'))
      .filter((section) => section.checkVisibility({ visibilityProperty: true }))
      .map((section) => section.getAttribute('aria-label'));
  }

  async function open(label: string): Promise<void> {
    entries()
      .find((entry) => entry.getAttribute('aria-label') === label)
      ?.click();
    await fixture.whenStable();
  }

  /** Uploads the JourneyProfile and the SegmentProfile, and confirms the upload. */
  async function uploadJourneyFileSet(store: WorkspaceStore): Promise<void> {
    await store.stageUpload([
      new File([JOURNEY_PROFILE], 'SFERA_JP.xml'),
      new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
    ]);
    await store.confirmUpload();
    await fixture.whenStable();
  }

  it('starts in the FileExplorer and offers the three views in the icon sidebar', () => {
    expect(page.querySelector('h1')?.textContent).toContain('Sfera Explorer');
    expect(entries().map((entry) => entry.getAttribute('aria-label'))).toEqual([
      'File explorer',
      'Journey view',
      'Review and export',
    ]);
    expect(currentEntry()).toEqual(['File explorer']);
    expect(shownViews()).toEqual(['File explorer']);
    expect(page.querySelector('app-file-explorer')?.textContent).toContain('Create a new Journey');
    for (const tag of ['sbb-icon-sidebar', 'sbb-icon-sidebar-button', 'sbb-button']) {
      expect(page.querySelector(tag)).toBeInstanceOf(customElements.get(tag));
    }
  });

  it('opens every view on an empty Journey file set and marks the current one', async () => {
    await open('Review and export');

    expect(currentEntry()).toEqual(['Review and export']);
    expect(shownViews()).toEqual(['Review and export']);

    await open('Journey view');

    expect(currentEntry()).toEqual(['Journey view']);
    expect(shownViews()).toEqual(['Journey view']);
    expect(page.querySelector('app-journey-view h2')?.textContent).toBe('No Journey loaded');
  });

  it('opens the FileExplorer from the JourneyView without a Journey file set', async () => {
    await open('Journey view');

    page.querySelector<HTMLElement>('app-journey-view .no-journey sbb-button')?.click();
    await fixture.whenStable();

    expect(shownViews()).toEqual(['File explorer']);
  });

  it('has no Zurück and no Weiter button', async () => {
    await uploadJourneyFileSet(fixture.debugElement.injector.get(WorkspaceStore));

    const labels = Array.from(page.querySelectorAll('sbb-button, sbb-secondary-button'), (button) =>
      button.textContent?.trim(),
    );
    expect(labels).not.toContain('Zurück');
    expect(labels).not.toContain('Weiter');
    expect(page.querySelector('sbb-stepper')).toBeNull();
  });

  it('keeps the search and the selected file of the FileExplorer after a switch to another view', async () => {
    await uploadJourneyFileSet(fixture.debugElement.injector.get(WorkspaceStore));
    const search = page.querySelector<HTMLInputElement>('#file-search')!;
    search.value = 'SP';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    page.querySelector<HTMLElement>('app-journey-file-list button')?.click();
    await fixture.whenStable();
    expect(page.querySelector('app-journey-file-details h2')?.textContent).toBe('SFERA_SP.xml');

    await open('Journey view');
    await open('File explorer');

    expect(page.querySelector<HTMLInputElement>('#file-search')?.value).toBe('SP');
    expect(page.querySelector('app-journey-file-details h2')?.textContent).toBe('SFERA_SP.xml');
  });

  it('shows a Row per JourneyPoint of the uploaded Journey file set and edits the selected one', async () => {
    const store = fixture.debugElement.injector.get(WorkspaceStore);

    await uploadJourneyFileSet(store);

    const rows = Array.from(page.querySelectorAll('app-journey-row'), texts);
    expect(rows).toEqual([
      ['Edit Alpwil', '12.4', 'Alpwil', 'AW', 'Stop'],
      ['Edit B400', '12.8', '30.0', 'block', 'B400'],
    ]);

    page.querySelector<HTMLElement>('app-journey-row button')?.click();
    await fixture.whenStable();
    const name = page.querySelector<HTMLInputElement>('#service-point-name');
    expect(name?.value).toBe('Alpwil');

    name!.value = 'Alpwil Dorf';
    name!.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(store.journeyPoints()[0]).toMatchObject({ name: 'Alpwil Dorf' });
    expect(texts(page.querySelector('app-journey-row')!)).toContain('Alpwil Dorf');
  });

  describe('the Rows of a Journey', () => {
    beforeEach(async () => {
      const store = fixture.debugElement.injector.get(WorkspaceStore);
      await store.stageUpload([
        new File([ROWS_JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([ROWS_SEGMENT_PROFILE], 'SFERA_SP.xml'),
      ]);
      await store.confirmUpload();
      await fixture.whenStable();
      // The heights need the Rows laid out, so the JourneyView must be the current view.
      await open('Journey view');
    });

    function rows(): HTMLElement[] {
      return Array.from(page.querySelectorAll<HTMLElement>('app-journey-row'));
    }

    /** The texts of a Row after the accessible name of its button. */
    function shown(row: Element): string[] {
      return texts(row).slice(1);
    }

    it('shows the name of a ServicePoint, then its abbreviation, then stop, skip or pass', () => {
      expect(rows().map(shown)).toEqual([
        ['Alpwil', 'AW', 'Stop'],
        ['entry / block / advance', 'A100'],
        ['Bachtal', 'Skip'],
        ['(no function)', 'B300'],
        ['CH', 'Pass'],
        ['exit'],
        ['Dorfmatt', 'DM'],
        ['TP_OTHER', 'Shunting_Point'],
      ]);
    });

    it('names every Row for a screen reader by its JourneyPoint', () => {
      expect(rows().map((row) => row.querySelector('button')?.textContent?.trim())).toEqual([
        'Edit Alpwil',
        'Edit A100',
        'Edit Bachtal',
        'Edit B300',
        'Edit CH',
        'Edit (no Signal name)',
        'Edit Dorfmatt',
        'Edit TP_OTHER',
      ]);
    });

    it('puts a filled circle on the JourneyPearlChain at a stop, a hollow one at a skipped stop, and none elsewhere', () => {
      const circles = rows().map((row) => {
        const circle = row.querySelector('.stop-circle');
        if (!circle) {
          return 'none';
        }
        const { backgroundColor, borderTopColor } = getComputedStyle(circle);
        return backgroundColor === borderTopColor ? 'filled' : 'hollow';
      });

      expect(circles).toEqual(['filled', 'none', 'hollow', 'none', 'none', 'none', 'none', 'none']);
    });

    it('makes a ServicePoint Row 64 px high and a Signal Row 44 px, and lets the Rows touch', () => {
      const boxes = rows().map((row) => row.getBoundingClientRect());

      expect(boxes.map((box) => box.height)).toEqual([64, 44, 64, 44, 64, 44, 64, 64]);
      for (const [index, box] of boxes.entries()) {
        if (index > 0) {
          expect(box.top).toBe(boxes[index - 1].bottom);
        }
      }
    });
  });

  it('edits the TP_ID of the selected ServicePoint and keeps it selected under its new key', async () => {
    const store = fixture.debugElement.injector.get(WorkspaceStore);
    await uploadJourneyFileSet(store);
    page.querySelector<HTMLElement>('app-journey-row button')?.click();
    await fixture.whenStable();
    const timingPointId = page.querySelector<HTMLInputElement>('#service-point-tp-id');
    expect(timingPointId?.value).toBe('Alpwil');

    timingPointId!.value = 'Alpwil Dorf';
    timingPointId!.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(store.journeyPoints()[0]).toMatchObject({
      key: 'tp:SP_1/Alpwil Dorf',
      timingPointId: 'Alpwil Dorf',
    });
    expect(page.querySelector('app-journey-row .selected')).not.toBeNull();
    expect(page.querySelector<HTMLInputElement>('#service-point-name')?.value).toBe('Alpwil');
    expect(page.querySelector('sbb-hint')?.textContent).not.toContain('Occurs');

    timingPointId!.value = '  ';
    timingPointId!.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(page.querySelector('sbb-error')?.textContent?.trim()).toBe('A TP_ID cannot be blank.');
    expect(store.journeyPoints()[0]).toMatchObject({ timingPointId: 'Alpwil Dorf' });
  });

  it('says how often a TP_ID occurs in the Journey, and refuses one its SegmentProfile uses', async () => {
    const store = fixture.debugElement.injector.get(WorkspaceStore);
    await store.stageUpload([
      new File(
        [
          JOURNEY_PROFILE.replace(
            '</JourneyProfile>',
            [
              '  <SegmentProfileReference SP_ID="SP_2" SP_VersionMajor="1" SP_VersionMinor="0">',
              '    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">',
              '      <TimingPointReference><TP_ID_Reference TP_ID="Alpwil"/></TimingPointReference>',
              '    </TimingPointConstraints>',
              '    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">',
              '      <TimingPointReference><TP_ID_Reference TP_ID="Zug"/></TimingPointReference>',
              '    </TimingPointConstraints>',
              '  </SegmentProfileReference>',
              '</JourneyProfile>',
            ].join('\n'),
          ),
        ],
        'SFERA_JP.xml',
      ),
      new File([SEGMENT_PROFILE], 'SFERA_SP_1.xml'),
      new File(
        [
          [
            '<SegmentProfile SP_ID="SP_2" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="1000">',
            '  <SP_Points>',
            '    <TimingPoint TP_ID="Alpwil" location="0"/>',
            '    <TimingPoint TP_ID="Zug" location="500"/>',
            '  </SP_Points>',
            '</SegmentProfile>',
          ].join('\n'),
        ],
        'SFERA_SP_2.xml',
      ),
    ]);
    await store.confirmUpload();
    await fixture.whenStable();
    const rows = page.querySelectorAll<HTMLElement>('app-journey-row button');
    expect(rows).toHaveLength(4);

    rows[2].click();
    await fixture.whenStable();

    const hint = () =>
      Array.from(page.querySelectorAll('sbb-hint'), (element) => element.textContent?.trim()).find(
        (text) => text?.startsWith('Occurs'),
      );
    expect(hint()).toBe('Occurs 2 times in this Journey.');

    const timingPointId = page.querySelector<HTMLInputElement>('#service-point-tp-id');
    timingPointId!.value = 'Zug';
    timingPointId!.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(page.querySelector('sbb-error')?.textContent?.trim()).toBe(
      'The SegmentProfile SP_2 already uses this TP_ID.',
    );
    expect(hint()).toBe('Occurs 2 times in this Journey.');
    expect(store.journeyPoints()[2]).toMatchObject({ key: 'tp:SP_2/Alpwil' });

    timingPointId!.value = 'Alpwil Dorf';
    timingPointId!.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(page.querySelector('sbb-error')).toBeNull();
    expect(hint()).toBeUndefined();
    expect(store.journeyPoints()[2]).toMatchObject({ key: 'tp:SP_2/Alpwil Dorf' });
  });

  describe('moving a JourneyPoint', () => {
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await uploadJourneyFileSet(store);
      // A drag needs the Rows laid out, so the JourneyView must be the current view.
      await open('Journey view');
    });

    function rows(): HTMLElement[] {
      return Array.from(page.querySelectorAll<HTMLElement>('app-journey-view ol > li'));
    }

    it('moves a Row as soon as the user drags it, into the location slot it was dropped into', async () => {
      const [first, second] = rows().map((row) => row.getBoundingClientRect());
      const x = first.left + first.width / 2;
      const y = first.top + first.height / 2;

      dispatchMouse(rows()[0], 'mousedown', x, y);
      dispatchMouse(document, 'mousemove', x, y + 10);
      dispatchMouse(document, 'mousemove', x, second.bottom - 2);
      dispatchMouse(document, 'mouseup', x, second.bottom - 2);

      // The drop lands once the dragged Row has animated back into the list.
      await vi.waitFor(() =>
        expect(store.journeyPoints().map((point) => point.key)).toEqual([
          'sig:SP_1/S1',
          'tp:SP_1/Alpwil',
        ]),
      );
      expect(store.journeyPoints().map((point) => point.location)).toEqual([0, 400]);
      expect(page.querySelector('.move-error')).toBeNull();
    });

    it('says why a drop into another SegmentProfile was refused, and leaves the Row where it was', async () => {
      store.clear();
      await store.stageUpload([
        new File(
          [
            [
              '<JourneyProfile>',
              '  <SegmentProfileReference SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0">',
              '    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">',
              '      <TimingPointReference><TP_ID_Reference TP_ID="Alpwil"/></TimingPointReference>',
              '    </TimingPointConstraints>',
              '  </SegmentProfileReference>',
              '  <SegmentProfileReference SP_ID="SP_2" SP_VersionMajor="1" SP_VersionMinor="0">',
              '    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">',
              '      <TimingPointReference><TP_ID_Reference TP_ID="Alpwil"/></TimingPointReference>',
              '    </TimingPointConstraints>',
              '  </SegmentProfileReference>',
              '</JourneyProfile>',
            ].join('\n'),
          ],
          'SFERA_JP.xml',
        ),
        new File(
          [
            '<SegmentProfile SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="1000"><SP_Points><TimingPoint TP_ID="Alpwil" location="0"/></SP_Points></SegmentProfile>',
          ],
          'SFERA_SP_1.xml',
        ),
        new File(
          [
            '<SegmentProfile SP_ID="SP_2" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="1000"><SP_Points><TimingPoint TP_ID="Alpwil" location="500"/></SP_Points></SegmentProfile>',
          ],
          'SFERA_SP_2.xml',
        ),
      ]);
      await store.confirmUpload();
      await fixture.whenStable();
      const [first, second] = rows().map((row) => row.getBoundingClientRect());
      const x = second.left + second.width / 2;
      const y = second.top + second.height / 2;

      dispatchMouse(rows()[1], 'mousedown', x, y);
      dispatchMouse(document, 'mousemove', x, y - 10);
      dispatchMouse(document, 'mousemove', x, first.top + 2);
      dispatchMouse(document, 'mouseup', x, first.top + 2);

      await vi.waitFor(() =>
        expect(page.querySelector('.move-error')?.textContent).toBe(
          'Not moved: the SegmentProfile SP_1 already has a TimingPoint with the TP_ID Alpwil.',
        ),
      );
      expect(store.journeyPoints().map((point) => point.key)).toEqual([
        'tp:SP_1/Alpwil',
        'tp:SP_2/Alpwil',
      ]);
    });

    it('selects a Row the user clicks without moving the pointer', async () => {
      const button = page.querySelector<HTMLElement>('app-journey-row button')!;
      const { left, top } = rows()[0].getBoundingClientRect();
      const [x, y] = [left + 10, top + 10];

      dispatchMouse(button, 'mousedown', x, y);
      dispatchMouse(document, 'mouseup', x, y);
      dispatchMouse(button, 'click', x, y);
      await fixture.whenStable();

      expect(page.querySelector<HTMLInputElement>('#service-point-name')?.value).toBe('Alpwil');
      expect(store.journeyPoints().map((point) => point.location)).toEqual([0, 400]);
    });
  });

  describe('SegmentView', () => {
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await store.stageUpload([
        new File([SEGMENTED_JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE_A], 'SFERA_SP_A.xml'),
        new File([SEGMENT_PROFILE_B], 'SFERA_SP_B.xml'),
        new File([SEGMENT_PROFILE_EMPTY], 'SFERA_SP_EMPTY.xml'),
      ]);
      await store.confirmUpload();
      await fixture.whenStable();
      await open('Journey view');
    });

    function segmentsTab(): HTMLButtonElement {
      const tab = Array.from(page.querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === 'Segments',
      );
      if (!tab) {
        throw new Error('No Segments tab');
      }
      return tab;
    }

    function boundaries(): HTMLElement[] {
      return Array.from(page.querySelectorAll<HTMLElement>('[aria-label^="Segment boundary"]'));
    }

    function boundary(segmentProfileId: string): HTMLElement {
      return page.querySelector(`[aria-label="Segment boundary ${segmentProfileId}"]`)!;
    }

    async function switchSegmentView(): Promise<void> {
      segmentsTab().click();
      await fixture.whenStable();
    }

    it('is off after an upload', () => {
      expect(segmentsTab().getAttribute('aria-pressed')).toBe('false');
      expect(boundaries()).toEqual([]);
    });

    it('shows a RangeBoundary per SegmentProfileReference in JourneyProfile order, and hides them again', async () => {
      await switchSegmentView();

      expect(segmentsTab().getAttribute('aria-pressed')).toBe('true');
      expect(boundaries().map((element) => element.getAttribute('aria-label'))).toEqual([
        'Segment boundary SP_A',
        'Segment boundary SP_GONE',
        'Segment boundary SP_B',
        'Segment boundary SP_EMPTY',
      ]);
      expect(boundaries().map((element) => element.tabIndex)).toEqual([0, 0, 0, 0]);

      await switchSegmentView();

      expect(segmentsTab().getAttribute('aria-pressed')).toBe('false');
      expect(boundaries()).toEqual([]);
    });

    it('labels a SegmentProfile with its length first, then its name, then its id', async () => {
      await switchSegmentView();

      expect(texts(boundary('SP_A'))).toEqual(['250000 m', 'Alpwil - Bachtal', 'SP_A']);
      expect(boundary('SP_A').closest('[title]')?.getAttribute('title')).toBe(
        '250000 m · Alpwil - Bachtal · SP_A',
      );
    });

    it('says which SegmentProfile was not uploaded and which one has no JourneyPoints', async () => {
      await switchSegmentView();

      expect(texts(boundary('SP_GONE'))).toEqual(['SP_GONE', 'not uploaded']);
      expect(texts(boundary('SP_EMPTY'))).toEqual([
        'SP_EMPTY',
        'Chilchberg - Dorfmatt',
        '300 m',
        'no JourneyPoints',
      ]);
    });

    it('keeps every Row and changes no file', async () => {
      const rows = () => Array.from(page.querySelectorAll('app-journey-row'), texts);
      const before = rows();

      await switchSegmentView();

      expect(rows()).toEqual(before);
      await switchSegmentView();
      expect(rows()).toEqual(before);
      expect(before.map(([name]) => name)).toEqual(['Edit Alpwil', 'Edit B400', 'Edit Bachtal']);
      expect(store.reviewFiles().map(({ changed }) => changed)).toEqual([
        false,
        false,
        false,
        false,
      ]);
    });

    it('breaks the RangeLines of two SegmentProfiles by 12 px, although their Rows touch', async () => {
      store.clear();
      await store.stageUpload([
        new File(
          [SEGMENTED_JOURNEY_PROFILE.replace(/ *<SegmentProfileReference SP_ID="SP_GONE".*\n/, '')],
          'SFERA_JP.xml',
        ),
        new File([SEGMENT_PROFILE_A], 'SFERA_SP_A.xml'),
        new File([SEGMENT_PROFILE_B], 'SFERA_SP_B.xml'),
        new File([SEGMENT_PROFILE_EMPTY], 'SFERA_SP_EMPTY.xml'),
      ]);
      await store.confirmUpload();
      await fixture.whenStable();
      await switchSegmentView();

      const [alpwil, b400, bachtal] = Array.from(page.querySelectorAll('app-journey-row'), (row) =>
        row.getBoundingClientRect(),
      );
      const [lineA, lineB] = ['SP_A', 'SP_B'].map((id) =>
        boundary(id).closest('li')!.getBoundingClientRect(),
      );
      expect(bachtal.top).toBe(b400.bottom);
      expect(lineA.top).toBe(alpwil.top + 6);
      expect(lineA.bottom).toBe(b400.bottom - 6);
      expect(lineB.top - lineA.bottom).toBe(12);
      expect(lineB.bottom).toBe(bachtal.bottom - 6);
    });

    it('runs the JourneyPearlChain through a placeholder between two Rows, and not through the last one', async () => {
      await switchSegmentView();

      const chain = (element: Element) =>
        element.querySelector<HTMLElement>('.journey-pearl-chain')!.getBoundingClientRect();
      const centre = ({ left, width }: DOMRect) => left + width / 2;
      const between = boundary('SP_GONE');
      expect(centre(chain(between))).toBe(centre(chain(page.querySelector('app-journey-row')!)));
      expect([chain(between).top, chain(between).bottom]).toEqual([
        between.getBoundingClientRect().top,
        between.getBoundingClientRect().bottom,
      ]);
      expect(chain(boundary('SP_EMPTY')).height).toBe(0);
    });

    it('still says that a Journey has no JourneyPoints', async () => {
      store.clear();
      await store.stageUpload([
        new File(
          [
            '<JourneyProfile><SegmentProfileReference SP_ID="SP_GONE" SP_VersionMajor="1"/></JourneyProfile>',
          ],
          'SFERA_JP.xml',
        ),
      ]);
      await store.confirmUpload();
      await fixture.whenStable();

      await switchSegmentView();

      expect(boundaries()).toHaveLength(1);
      expect(page.querySelector('app-journey-view')?.textContent).toContain(
        'The Journey has no Service Points or Signals to show.',
      );
    });

    it('moves a dragged Row as it does with the SegmentView off', async () => {
      await switchSegmentView();
      const rows = Array.from(page.querySelectorAll<HTMLElement>('li[id^="journey-row-"]'));
      const [first, second] = rows.map((row) => row.getBoundingClientRect());
      const x = first.left + first.width / 2;
      const y = first.top + first.height / 2;

      dispatchMouse(rows[0], 'mousedown', x, y);
      dispatchMouse(document, 'mousemove', x, y + 10);
      dispatchMouse(document, 'mousemove', x, second.bottom - 2);
      dispatchMouse(document, 'mouseup', x, second.bottom - 2);

      await vi.waitFor(() =>
        expect(store.journeyPoints().map(({ key, location }) => [key, location])).toEqual([
          ['sig:SP_A/S1', 0],
          ['tp:SP_A/Alpwil', 400],
          ['tp:SP_B/Bachtal', 500],
        ]),
      );
      expect(boundaries()).toHaveLength(4);
    });
  });

  describe('deleting a JourneyPoint', () => {
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await uploadJourneyFileSet(store);
      // Focus can only move to a Row of the current view.
      await open('Journey view');
    });

    function dialog(): HTMLElement & { isOpen: boolean } {
      return page.querySelector('app-journey-view sbb-dialog')!;
    }

    async function openFromSidebar(): Promise<void> {
      page.querySelector<HTMLElement>('app-journey-row button')?.click();
      await fixture.whenStable();
      page.querySelector<HTMLElement>('sbb-sidebar sbb-secondary-button.delete')!.click();
      await fixture.whenStable();
      await vi.waitFor(() => expect(dialog().isOpen).toBe(true));
    }

    it('asks first, then deletes, closes the sidebar and announces it', async () => {
      await openFromSidebar();
      expect(page.querySelector<HTMLElement & { opened: boolean }>('sbb-sidebar')?.opened).toBe(
        true,
      );

      expect(page.querySelector('app-journey-view sbb-dialog-title')?.textContent?.trim()).toBe(
        'Delete Service Point Alpwil?',
      );

      page.querySelector<HTMLElement>('app-journey-view sbb-dialog-actions sbb-button')!.click();
      await vi.waitFor(() => expect(store.journeyPoints()).toHaveLength(1));
      await fixture.whenStable();

      expect(store.journeyPoints()[0]).toMatchObject({ kind: 'signal', signalName: 'B400' });
      expect(page.querySelector<HTMLElement & { opened: boolean }>('sbb-sidebar')?.opened).toBe(
        false,
      );
      expect(page.querySelector('[aria-live="polite"]')?.textContent).toBe(
        'Deleted Service Point Alpwil',
      );
      await vi.waitFor(() =>
        expect(document.activeElement?.closest('li')?.id).toBe('journey-row-sig:SP_1/S1'),
      );
    });

    it('changes nothing when the user cancels', async () => {
      await openFromSidebar();

      page
        .querySelector<HTMLElement>('app-journey-view sbb-dialog-actions sbb-secondary-button')!
        .click();
      await vi.waitFor(() => expect(dialog().isOpen).toBe(false));
      await fixture.whenStable();

      expect(store.journeyPoints()).toHaveLength(2);
    });

    it('opens the same confirmation with the Delete key on a focused Row', async () => {
      page
        .querySelectorAll('app-journey-row button')[1]
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
      await fixture.whenStable();

      await vi.waitFor(() => expect(dialog().isOpen).toBe(true));
      expect(page.querySelector('app-journey-view sbb-dialog-title')?.textContent?.trim()).toBe(
        'Delete Signal B400?',
      );
    });
  });

  describe('adding a JourneyPoint', () => {
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await uploadJourneyFileSet(store);
    });

    function button(tag: string, text: string): HTMLElement {
      const found = Array.from(page.querySelectorAll<HTMLElement>(tag)).find((element) =>
        element.textContent?.includes(text),
      );
      if (!found) {
        throw new Error(`No ${tag} with ${text}`);
      }
      return found;
    }

    async function placeSignal(signalName: string): Promise<HTMLElement> {
      button('sbb-secondary-button', 'Add').click();
      await fixture.whenStable();
      expect(page.querySelector('sbb-sidebar-title')?.textContent).toBe('Add a JourneyPoint');
      button('app-journey-point-type-picker sbb-card-button', 'Add a Signal').click();
      await fixture.whenStable();
      const name = page.querySelector<HTMLInputElement>('#new-signal-name')!;
      name.value = signalName;
      name.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      button('sbb-button', 'Place in the Journey view').click();
      await fixture.whenStable();
      return page.querySelector<HTMLElement>('li.ghost')!;
    }

    async function press(element: HTMLElement, key: string): Promise<void> {
      element.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
    }

    it('places a ghost row with the arrow keys and inserts it at its gap', async () => {
      const ghost = await placeSignal('P9');
      await press(ghost, 'ArrowUp');
      await press(ghost, 'ArrowUp');
      await press(ghost, 'ArrowDown');

      expect(texts(page.querySelector('li.ghost')!)).toContain('SP_1');

      await press(page.querySelector<HTMLElement>('li.ghost')!, 'Enter');

      expect(store.journeyPoints().map((point) => point.location)).toEqual([0, 200, 400]);
      expect(store.journeyPoints()[1]).toMatchObject({ kind: 'signal', signalName: 'P9' });
      expect(page.querySelector('li.ghost')).toBeNull();
      // The title is the SignalName in bold, and the kind below it.
      const title = page.querySelectorAll('sbb-sidebar-title app-journey-point-title span');
      expect(Array.from(title, (span) => span.textContent)).toEqual(['P9', 'Signal']);
    });

    it('offers no delete while a ghost row is being placed', async () => {
      await placeSignal('P9');

      page
        .querySelector('app-journey-row button')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
      await fixture.whenStable();

      expect(
        page.querySelector<HTMLElement & { isOpen: boolean }>('app-journey-view sbb-dialog')
          ?.isOpen,
      ).toBe(false);
      expect(store.journeyPoints()).toHaveLength(2);
    });

    it('changes nothing when the user aborts the placement', async () => {
      await placeSignal('P9');

      button('sbb-secondary-button', 'Abort').click();
      await fixture.whenStable();

      expect(page.querySelector('li.ghost')).toBeNull();
      expect(store.journeyPoints()).toHaveLength(2);
    });

    it('marks an inserted JourneyPoint as selected without the found blink', async () => {
      const animate = vi.spyOn(Element.prototype, 'animate');
      const ghost = await placeSignal('P9');

      await press(ghost, 'Enter');

      expect(texts(page.querySelector('app-journey-row .selected')!)).toContain('P9');
      expect(foundBlinks(animate)).toBe(0);
    });
  });

  describe('the settings of the JourneyView', () => {
    beforeEach(async () => {
      const store = fixture.debugElement.injector.get(WorkspaceStore);
      // Alpwil arrives 30 seconds after its PlannedArrivalTime.
      const timed = JOURNEY_PROFILE.replace(
        '<TimingPointConstraints TP_StopSkipPass="Stopping_Point">',
        '<TimingPointConstraints TP_StopSkipPass="Stopping_Point" ' +
          'TP_latestArrivalTime="2026-12-04T10:00:30Z" TP_PlannedLatestArrivalTime="2026-12-04T10:00:00Z">',
      );
      await store.stageUpload([
        new File([timed], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
      ]);
      await store.confirmUpload();
      await fixture.whenStable();
      await open('Journey view');
    });

    function differences(): string[] {
      return Array.from(page.querySelectorAll('app-journey-row .difference'), (chip) =>
        chip.textContent!.trim(),
      );
    }

    /** The toggle check of the settings menu. */
    function differencesSetting(): HTMLElement & { checked: boolean } {
      const toggle = Array.from(
        page.querySelectorAll<HTMLElement & { checked: boolean }>('sbb-menu sbb-toggle-check'),
      ).find((element) => element.textContent?.trim() === 'Display Planned Time Deviations');
      if (!toggle) {
        throw new Error('No setting for the differences from planned times');
      }
      return toggle;
    }

    it('shows the differences from planned times at first', () => {
      expect(differences()).toEqual(['+0:30']);
      expect(differencesSetting().checked).toBe(true);
    });

    it('hides and shows the differences with the setting beside the Add button', async () => {
      const settings = page.querySelector<HTMLElement>(
        '[aria-label="Settings of the Journey view"]',
      );
      const buttons = Array.from(page.querySelectorAll('.toolbar sbb-secondary-button'));
      expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Add', '']);
      expect(buttons[1]).toBe(settings);

      settings!.click();
      differencesSetting().click();
      await fixture.whenStable();

      expect(differences()).toEqual([]);
      expect(differencesSetting().checked).toBe(false);
      // The time stays. Its hour depends on the time zone of the browser.
      expect(page.querySelector('app-journey-row .time')?.textContent?.trim()).toMatch(
        /^\d\d:00:3$/,
      );

      differencesSetting().click();
      await fixture.whenStable();

      expect(differences()).toEqual(['+0:30']);
    });
  });

  describe('searching', () => {
    it('selects the Row a search jumps to and blinks its border once', async () => {
      const store = fixture.debugElement.injector.get(WorkspaceStore);
      await uploadJourneyFileSet(store);
      const search = page.querySelector<HTMLInputElement>('#journey-search')!;
      search.value = 'B400';
      search.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      const animate = vi.spyOn(Element.prototype, 'animate');
      const option = Array.from(page.querySelectorAll('sbb-option')).find((element) =>
        element.textContent?.includes('B400'),
      )!;

      option.dispatchEvent(new Event('optionselected'));
      await fixture.whenStable();

      expect(texts(page.querySelector('app-journey-row .selected')!)).toContain('B400');
      expect(foundBlinks(animate)).toBe(1);

      option.dispatchEvent(new Event('optionselected'));
      await fixture.whenStable();

      expect(foundBlinks(animate)).toBe(1);
    });
  });

  /** How often the found border of a Row started to blink. */
  function foundBlinks(animate: { mock: { contexts: unknown[] } }): number {
    return animate.mock.contexts.filter(
      (element) => element instanceof Element && element.classList.contains('found-ring'),
    ).length;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });
});
