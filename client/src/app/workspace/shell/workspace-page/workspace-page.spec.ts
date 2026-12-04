import { ComponentFixture, TestBed } from '@angular/core/testing';
import { page as browserPage } from 'vitest/browser';
import type { SbbButtonElement } from '@sbb-esta/lyne-elements/button.pure.js';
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
</SegmentProfile>
`;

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

  // The browser is desktop only. In the default narrow test frame, Lyne closes the side sidebar.
  beforeAll(() => browserPage.viewport(1280, 900));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkspacePage],
    }).compileComponents();

    fixture = TestBed.createComponent(WorkspacePage);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  function weiter(): SbbButtonElement | null {
    return page.querySelector<SbbButtonElement>('sbb-button[sbb-stepper-next]');
  }

  it('starts at the import step and offers no next step before the first upload', () => {
    expect(page.querySelector('h1')?.textContent).toContain('Journey editor');
    expect(
      Array.from(page.querySelectorAll('sbb-step-label'), (label) => label.textContent?.trim()),
    ).toEqual(['Importieren', 'Bearbeiten', 'Überprüfen']);
    expect(page.textContent).toContain('No Journey is loaded.');
    expect(weiter()?.disabled).toBe(true);
    for (const tag of ['sbb-stepper', 'sbb-file-selector', 'sbb-button']) {
      expect(page.querySelector(tag)).toBeInstanceOf(customElements.get(tag));
    }
  });

  it('shows a card per JourneyPoint of the uploaded Journey and edits the selected one', async () => {
    const store = fixture.debugElement.injector.get(WorkspaceStore);

    await store.upload([
      new File([JOURNEY_PROFILE], 'SFERA_JP.xml'),
      new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
    ]);
    await fixture.whenStable();

    expect(weiter()?.disabled).toBe(false);
    const cards = Array.from(page.querySelectorAll('app-journey-card sbb-card'), texts);
    expect(cards).toEqual([
      ['Edit Alpwil', 'Alpwil', 'AW · Stop', '0 m'],
      ['Edit B400', 'B400', 'block', '400 m'],
    ]);

    page.querySelector<HTMLElement>('app-journey-card sbb-card-button')?.click();
    await fixture.whenStable();
    const name = page.querySelector<HTMLInputElement>('#service-point-name');
    expect(name?.value).toBe('Alpwil');

    name!.value = 'Alpwil Dorf';
    name!.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(store.journeyPoints()[0]).toMatchObject({ name: 'Alpwil Dorf' });
    expect(page.querySelector('app-journey-card sbb-title')?.textContent).toBe('Alpwil Dorf');
  });

  describe('moving a JourneyPoint', () => {
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await store.upload([
        new File([JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
      ]);
      await fixture.whenStable();
      // A drag needs the cards laid out, so the Journey view must be the visible step.
      weiter()!.click();
      await fixture.whenStable();
    });

    function cards(): HTMLElement[] {
      return Array.from(
        page.querySelectorAll<HTMLElement>('ol.card-list > li:not(.segment-insert)'),
      );
    }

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

    it('moves a card as soon as the user drags it', async () => {
      const [first, second] = cards().map((card) => card.getBoundingClientRect());
      const x = first.left + first.width / 2;
      const y = first.top + first.height / 2;

      dispatchMouse(cards()[0], 'mousedown', x, y);
      dispatchMouse(document, 'mousemove', x, y + 10);
      dispatchMouse(document, 'mousemove', x, second.bottom - 2);
      dispatchMouse(document, 'mouseup', x, second.bottom - 2);

      // The drop lands once the dragged card has animated back into the list.
      await vi.waitFor(() =>
        expect(store.journeyPoints().map((point) => point.location)).toEqual([400, 700]),
      );
      expect(store.journeyPoints()[1]).toMatchObject({ kind: 'servicePoint', name: 'Alpwil' });
    });

    it('selects a card the user clicks without moving the pointer', async () => {
      const button = page.querySelector<HTMLElement>('app-journey-card sbb-card-button')!;
      const { left, top } = cards()[0].getBoundingClientRect();
      const [x, y] = [left + 10, top + 10];

      dispatchMouse(button, 'mousedown', x, y);
      dispatchMouse(document, 'mouseup', x, y);
      dispatchMouse(button, 'click', x, y);
      await fixture.whenStable();

      expect(page.querySelector<HTMLInputElement>('#service-point-name')?.value).toBe('Alpwil');
      expect(store.journeyPoints().map((point) => point.location)).toEqual([0, 400]);
    });
  });

  describe('deleting a JourneyPoint', () => {
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await store.upload([
        new File([JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
      ]);
      await fixture.whenStable();
      // Focus can only move to a card of the visible step.
      weiter()!.click();
      await fixture.whenStable();
    });

    function dialog(): HTMLElement & { isOpen: boolean } {
      return page.querySelector('sbb-dialog')!;
    }

    async function openFromSidebar(): Promise<void> {
      page.querySelector<HTMLElement>('app-journey-card sbb-card-button')?.click();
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

      expect(page.querySelector('sbb-dialog-title')?.textContent?.trim()).toBe(
        'Delete Service Point Alpwil at 0 m?',
      );

      page.querySelector<HTMLElement>('sbb-dialog-actions sbb-button')!.click();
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
        expect(document.activeElement?.closest('li')?.id).toBe('journey-card-sig:S1'),
      );
    });

    it('changes nothing when the user cancels', async () => {
      await openFromSidebar();

      page.querySelector<HTMLElement>('sbb-dialog-actions sbb-secondary-button')!.click();
      await vi.waitFor(() => expect(dialog().isOpen).toBe(false));
      await fixture.whenStable();

      expect(store.journeyPoints()).toHaveLength(2);
    });

    it('opens the same confirmation with the Delete key on a focused card', async () => {
      page
        .querySelectorAll('app-journey-card sbb-card-button')[1]
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
      await fixture.whenStable();

      await vi.waitFor(() => expect(dialog().isOpen).toBe(true));
      expect(page.querySelector('sbb-dialog-title')?.textContent?.trim()).toBe(
        'Delete Signal B400 at 400 m?',
      );
    });
  });

  describe('adding a JourneyPoint', () => {
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await store.upload([
        new File([JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
      ]);
      await fixture.whenStable();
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

    it('places a ghost card with the arrow keys and inserts it at its gap', async () => {
      const ghost = await placeSignal('P9');
      await press(ghost, 'ArrowUp');
      await press(ghost, 'ArrowUp');
      await press(ghost, 'ArrowDown');

      expect(texts(page.querySelector('li.ghost')!)).toContain('SP_1 · 200 m');

      await press(page.querySelector<HTMLElement>('li.ghost')!, 'Enter');

      expect(store.journeyPoints().map((point) => point.location)).toEqual([0, 200, 400]);
      expect(store.journeyPoints()[1]).toMatchObject({ kind: 'signal', signalName: 'P9' });
      expect(page.querySelector('li.ghost')).toBeNull();
      expect(page.querySelector('sbb-sidebar-title')?.textContent).toBe('Signal: P9');
    });

    it('offers no delete while a ghost card is being placed', async () => {
      await placeSignal('P9');

      page
        .querySelector('app-journey-card sbb-card-button')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
      await fixture.whenStable();

      expect(page.querySelector('sbb-dialog')?.isOpen).toBe(false);
      expect(store.journeyPoints()).toHaveLength(2);
    });

    it('changes nothing when the user aborts the placement', async () => {
      await placeSignal('P9');

      button('sbb-secondary-button', 'Abort').click();
      await fixture.whenStable();

      expect(page.querySelector('li.ghost')).toBeNull();
      expect(store.journeyPoints()).toHaveLength(2);
    });
  });

  describe('Segment view', () => {
    const SEGMENT_JOURNEY_PROFILE = `<JourneyProfile>
  <SegmentProfileReference SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="Alpwil"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="SP_GONE" SP_VersionMajor="1" SP_VersionMinor="0"/>
  <SegmentProfileReference SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0"/>
</JourneyProfile>
`;
    const EMPTY_SEGMENT_PROFILE = `<SegmentProfile SP_ID="SP_EMPTY" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="300" SP_Name="Leerhof">
  <SP_Points/>
</SegmentProfile>
`;
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await store.upload([
        new File([SEGMENT_JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File(
          [SEGMENT_PROFILE.replace('SP_Length="1000"', 'SP_Length="1000" SP_Name="Alp"')],
          'SFERA_SP.xml',
        ),
        new File([EMPTY_SEGMENT_PROFILE], 'SFERA_SP_EMPTY.xml'),
      ]);
      await fixture.whenStable();
    });

    function toggle(): HTMLElement {
      return page.querySelector<HTMLElement>('sbb-toggle-check.segment-view-toggle')!;
    }

    function rows(): string[] {
      return Array.from(page.querySelectorAll('ol.card-list > li:not(.segment-insert)'), (row) =>
        row.matches('.segment-boundary')
          ? `boundary ${texts(row).join(' ')}`
          : `card ${texts(row)[1]}`,
      );
    }

    it('is off by default and shows no Segment boundary', () => {
      expect(toggle().textContent).toContain('Segment view');
      expect(page.querySelector('.segment-boundary')).toBeNull();
      expect(rows()).toEqual(['card Alpwil', 'card B400']);
    });

    it('shows a Segment boundary above the cards of every SegmentProfileReference', async () => {
      toggle().click();
      await fixture.whenStable();

      expect(rows()).toEqual([
        'boundary SP_1 · Alp · 1000 m',
        'card Alpwil',
        'card B400',
        'boundary SP_GONE · not uploaded',
        'boundary SP_EMPTY · Leerhof · 300 m',
      ]);
    });

    it('makes every Segment boundary reachable with the keyboard and names it by its SP_ID', async () => {
      toggle().click();
      await fixture.whenStable();

      const boundaries = Array.from(
        page.querySelectorAll<HTMLElement>('.segment-boundary [tabindex="0"]'),
      );
      expect(boundaries.map((boundary) => boundary.getAttribute('aria-label'))).toEqual([
        'Segment boundary SP_1, Alp, 1000 m',
        'Segment boundary SP_GONE, not uploaded',
        'Segment boundary SP_EMPTY, Leerhof, 300 m',
      ]);
    });

    it('keeps its state and changes no XML when switched', async () => {
      const before = store.reviewFiles().map((file) => file.changed);

      toggle().click();
      await fixture.whenStable();
      await store.upload([
        new File([SEGMENT_JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
      ]);
      await fixture.whenStable();

      expect(page.querySelectorAll('.segment-boundary')).toHaveLength(3);
      toggle().click();
      await fixture.whenStable();
      expect(page.querySelector('.segment-boundary')).toBeNull();
      expect(before.every((changed) => !changed)).toBe(true);
      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });
  });
  describe('dragging a Segment boundary', () => {
    const BOUNDARY_JOURNEY_PROFILE = `<JourneyProfile>
  <SegmentProfileReference SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="Alpwil"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="SP_2" SP_VersionMajor="1" SP_VersionMinor="0"/>
  <SegmentProfileReference SP_ID="SP_GONE" SP_VersionMajor="1" SP_VersionMinor="0"/>
  <SegmentProfileReference SP_ID="SP_3" SP_VersionMajor="1" SP_VersionMinor="0"/>
</JourneyProfile>
`;
    const SECOND_SEGMENT_PROFILE = `<SegmentProfile SP_ID="SP_2" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="500">
  <SP_Points>
    <Signal>
      <Signal_ID signal_ID_Physical="S2" location="200"/>
      <SignalPhysicalCharacteristics visualIdentifier="B200"/>
    </Signal>
  </SP_Points>
</SegmentProfile>
`;
    const THIRD_SEGMENT_PROFILE = `<SegmentProfile SP_ID="SP_3" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="300">
  <SP_Points/>
</SegmentProfile>
`;
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await store.upload([
        new File([BOUNDARY_JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
        new File([SECOND_SEGMENT_PROFILE], 'SFERA_SP_2.xml'),
        new File([THIRD_SEGMENT_PROFILE], 'SFERA_SP_3.xml'),
      ]);
      await fixture.whenStable();
      page.querySelector<HTMLElement>('sbb-toggle-check.segment-view-toggle')!.click();
      await fixture.whenStable();
    });

    function rows(): string[] {
      return Array.from(page.querySelectorAll('ol.card-list > li:not(.segment-insert)'), (row) =>
        row.matches('.segment-boundary')
          ? `boundary ${texts(row)[0].split(' · ')[0]}`
          : `card ${texts(row)[1]}`,
      );
    }

    function boundary(segmentProfileId: string): HTMLElement {
      const found = Array.from(
        page.querySelectorAll<HTMLElement>('.segment-boundary [tabindex="0"]'),
      ).find((element) =>
        element.getAttribute('aria-label')?.includes(`boundary ${segmentProfileId},`),
      );
      if (!found) {
        throw new Error(`No Segment boundary ${segmentProfileId}`);
      }
      return found;
    }

    async function press(element: HTMLElement, key: string): Promise<void> {
      element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await fixture.whenStable();
    }

    function disabledBoundaries(): boolean[] {
      return Array.from(page.querySelectorAll('.segment-boundary'), (row) =>
        row.classList.contains('cdk-drag-disabled'),
      );
    }

    function announcement(): string {
      return page.querySelector('[aria-live="polite"]')?.textContent ?? '';
    }

    function placed(): string[] {
      return store.journeyPoints().map((point) => `${point.segmentProfileId} ${point.location}`);
    }

    it('previews a move one card per press without changing the XML', async () => {
      await press(boundary('SP_2'), 'ArrowUp');

      expect(rows()).toEqual([
        'boundary SP_1',
        'card Alpwil',
        'boundary SP_2',
        'card B400',
        'card B200',
        'boundary SP_GONE',
        'boundary SP_3',
      ]);
      expect(placed()).toEqual(['SP_1 0', 'SP_1 400', 'SP_2 200']);
      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);

      await press(boundary('SP_2'), 'ArrowUp');
      expect(rows().slice(0, 3)).toEqual(['boundary SP_1', 'boundary SP_2', 'card Alpwil']);
      await press(boundary('SP_2'), 'ArrowUp');
      expect(rows().slice(0, 3)).toEqual(['boundary SP_1', 'boundary SP_2', 'card Alpwil']);
    });

    it('keeps focus on the Segment boundary while it previews', async () => {
      weiter()!.click();
      await fixture.whenStable();
      boundary('SP_2').focus();
      await press(boundary('SP_2'), 'ArrowUp');
      await vi.waitFor(() => expect(document.activeElement).toBe(boundary('SP_2')));
    });

    it('applies the preview with Enter, spreads the cards and announces the move', async () => {
      await press(boundary('SP_2'), 'ArrowUp');
      await press(boundary('SP_2'), 'Enter');

      expect(placed()).toEqual(['SP_1 0', 'SP_2 100', 'SP_2 200']);
      expect(rows()).toEqual([
        'boundary SP_1',
        'card Alpwil',
        'boundary SP_2',
        'card B400',
        'card B200',
        'boundary SP_GONE',
        'boundary SP_3',
      ]);
      expect(announcement()).toBe('Moved 1 JourneyPoint to SP_2');
    });

    it('moves the first cards down to the SegmentProfile above', async () => {
      await press(boundary('SP_2'), 'ArrowDown');
      await press(boundary('SP_2'), 'ArrowDown');
      expect(rows().slice(0, 5)).toEqual([
        'boundary SP_1',
        'card Alpwil',
        'card B400',
        'card B200',
        'boundary SP_2',
      ]);
      await press(boundary('SP_2'), 'Enter');

      expect(placed()).toEqual(['SP_1 0', 'SP_1 400', 'SP_1 700']);
      expect(announcement()).toBe('Moved 1 JourneyPoint to SP_1');
    });

    it('cancels the preview with Escape', async () => {
      await press(boundary('SP_2'), 'ArrowUp');
      await press(boundary('SP_2'), 'Escape');

      expect(rows().slice(0, 4)).toEqual([
        'boundary SP_1',
        'card Alpwil',
        'card B400',
        'boundary SP_2',
      ]);
      await press(boundary('SP_2'), 'Enter');
      expect(placed()).toEqual(['SP_1 0', 'SP_1 400', 'SP_2 200']);
      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });

    it('does not move the first Segment boundary or one next to a SegmentProfile not uploaded', async () => {
      const before = rows();

      for (const id of ['SP_1', 'SP_GONE', 'SP_3']) {
        await press(boundary(id), 'ArrowUp');
        await press(boundary(id), 'ArrowDown');
      }

      expect(rows()).toEqual(before);
      const disabled = Array.from(page.querySelectorAll('.segment-boundary')).map((row) =>
        row.classList.contains('cdk-drag-disabled'),
      );
      expect(disabled).toEqual([true, false, true, true]);
    });

    /** Opens the add sidebar and fills in a Signal, stopping before the ghost card is placed. */
    async function fillSignal(): Promise<void> {
      Array.from(page.querySelectorAll<HTMLElement>('sbb-secondary-button'))
        .find((element) => element.textContent?.includes('Add'))!
        .click();
      await fixture.whenStable();
      Array.from(
        page.querySelectorAll<HTMLElement>('app-journey-point-type-picker sbb-card-button'),
      )
        .find((element) => element.textContent?.includes('Add a Signal'))!
        .click();
      await fixture.whenStable();
      const name = page.querySelector<HTMLInputElement>('#new-signal-name')!;
      name.value = 'P9';
      name.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }

    async function placeFilledSignal(): Promise<void> {
      Array.from(page.querySelectorAll<HTMLElement>('sbb-button'))
        .find((element) => element.textContent?.includes('Place in the Journey view'))!
        .click();
      await fixture.whenStable();
    }

    it('can still be moved while the user fills in a new JourneyPoint', async () => {
      await fillSignal();

      expect(disabledBoundaries()).toEqual([true, false, true, true]);
      await press(boundary('SP_2'), 'ArrowUp');
      await press(boundary('SP_2'), 'Enter');

      expect(placed()).toEqual(['SP_1 0', 'SP_2 100', 'SP_2 200']);
    });

    it('cannot be dragged while a ghost card is being placed', async () => {
      await fillSignal();
      await placeFilledSignal();
      expect(page.querySelector('li.ghost')).not.toBeNull();
      const before = placed();
      const disabledBefore = disabledBoundaries();

      await press(boundary('SP_2'), 'ArrowUp');
      await press(boundary('SP_2'), 'Enter');

      expect(placed()).toEqual(before);
      expect(page.querySelector('li.ghost')).not.toBeNull();
      expect(disabledBefore).toEqual([true, true, true, true]);
      expect(disabledBoundaries()).toEqual([true, true, true, true]);
    });

    it('locks Insert SegmentProfile only while a ghost card is being placed', async () => {
      const insertDisabled = (): boolean[] =>
        Array.from(
          page.querySelectorAll<HTMLButtonElement>('.segment-insert sbb-secondary-button'),
          (b) => b.disabled,
        );

      await fillSignal();
      expect(insertDisabled()).toEqual(Array(5).fill(false));

      await placeFilledSignal();
      expect(insertDisabled()).toEqual(Array(5).fill(true));
    });

    describe('with the pointer', () => {
      beforeEach(async () => {
        // A drag needs the cards laid out, so the Journey view must be the visible step.
        weiter()!.click();
        await fixture.whenStable();
      });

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

      function listItem(index: number): HTMLElement {
        return page.querySelectorAll<HTMLElement>('ol.card-list > li:not(.segment-insert)')[index];
      }

      it('moves the JourneyPoints a dragged Segment boundary passes', async () => {
        const handle = listItem(3).getBoundingClientRect();
        const target = listItem(2).getBoundingClientRect();
        const x = handle.left + handle.width / 2;
        const y = handle.top + handle.height / 2;
        const to = target.top + 2;

        dispatchMouse(listItem(3), 'mousedown', x, y);
        dispatchMouse(document, 'mousemove', x, y - 10);
        dispatchMouse(document, 'mousemove', x, to);
        dispatchMouse(document, 'mouseup', x, to);

        await vi.waitFor(() => expect(placed()).toEqual(['SP_1 0', 'SP_2 100', 'SP_2 200']));
        expect(announcement()).toBe('Moved 1 JourneyPoint to SP_2');
      });

      it('moves a dragged Segment boundary at most up to the Segment boundary above', async () => {
        const handle = listItem(3).getBoundingClientRect();
        const x = handle.left + handle.width / 2;
        const y = handle.top + handle.height / 2;
        const to = listItem(1).getBoundingClientRect().top + 2;

        dispatchMouse(listItem(3), 'mousedown', x, y);
        dispatchMouse(document, 'mousemove', x, y - 10);
        dispatchMouse(document, 'mousemove', x, to);
        dispatchMouse(document, 'mouseup', x, to);

        await vi.waitFor(() => expect(placed()).toEqual(['SP_2 67', 'SP_2 133', 'SP_2 200']));
        expect(rows().slice(0, 4)).toEqual([
          'boundary SP_1',
          'boundary SP_2',
          'card Alpwil',
          'card B400',
        ]);
      });
    });
  });

  describe('inserting and removing a SegmentProfile', () => {
    const TWO_JOURNEY_PROFILE = `<JourneyProfile>
  <SegmentProfileReference SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="Alpwil"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="SP_2" SP_VersionMajor="1" SP_VersionMinor="0"/>
</JourneyProfile>
`;
    const SECOND = `<SegmentProfile SP_ID="SP_2" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="500" SP_Name="Zwei">
  <SP_Points/>
</SegmentProfile>
`;
    let store: WorkspaceStore;

    beforeEach(async () => {
      store = fixture.debugElement.injector.get(WorkspaceStore);
      await store.upload([
        new File([TWO_JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
        new File([SECOND], 'SFERA_SP_2.xml'),
      ]);
      await fixture.whenStable();
      // Focus can only move to a Segment boundary of the visible step.
      weiter()!.click();
      await fixture.whenStable();
      page.querySelector<HTMLElement>('sbb-toggle-check.segment-view-toggle')!.click();
      await fixture.whenStable();
    });

    function inserts(): HTMLElement[] {
      return Array.from(page.querySelectorAll<HTMLElement>('.segment-insert sbb-secondary-button'));
    }

    function rows(): string[] {
      return Array.from(page.querySelectorAll('ol.card-list > li'), (row) =>
        row.matches('.segment-insert')
          ? 'insert'
          : row.matches('.segment-boundary')
            ? `boundary ${texts(row)[0].split(' · ')[0]}`
            : `card ${texts(row)[1]}`,
      );
    }

    async function type(selector: string, value: string): Promise<void> {
      const input = page.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }

    function insertButton(): HTMLElement & { disabled: boolean } {
      return page.querySelector('app-segment-profile-form sbb-button')!;
    }

    async function insertAt(index: number, length: string, name = ''): Promise<void> {
      inserts()[index].click();
      await fixture.whenStable();
      await type('#new-segment-profile-length', length);
      await type('#new-segment-profile-name', name);
      insertButton().click();
      await fixture.whenStable();
    }

    function removeButtons(): HTMLElement[] {
      return Array.from(page.querySelectorAll<HTMLElement>('app-segment-boundary .remove'));
    }

    it('shows an Insert SegmentProfile action between every two Segment boundaries, and only in the Segment view', async () => {
      expect(rows()).toEqual([
        'insert',
        'boundary SP_1',
        'card Alpwil',
        'card B400',
        'insert',
        'boundary SP_2',
        'insert',
      ]);

      page.querySelector<HTMLElement>('sbb-toggle-check.segment-view-toggle')!.click();
      await fixture.whenStable();

      expect(inserts()).toHaveLength(0);
    });

    it('needs SP_Length as whole metres above 0 and aborts without a change', async () => {
      inserts()[1].click();
      await fixture.whenStable();

      expect(page.querySelector('sbb-sidebar sbb-sidebar-title')?.textContent).toContain(
        'Insert SegmentProfile',
      );
      expect(insertButton().disabled).toBe(true);
      for (const invalid of ['0', '-3', '1.5']) {
        await type('#new-segment-profile-length', invalid);
        expect(insertButton().disabled).toBe(true);
        expect(page.querySelector('app-segment-profile-form sbb-error')).not.toBeNull();
      }
      await type('#new-segment-profile-length', '250');
      expect(insertButton().disabled).toBe(false);

      page.querySelector<HTMLElement>('app-segment-profile-form sbb-secondary-button')!.click();
      await fixture.whenStable();

      expect(page.querySelector('app-segment-profile-form')).toBeNull();
      expect(store.segmentProfiles()).toHaveLength(2);
      expect(store.reviewFiles().every((file) => !file.changed)).toBe(true);
    });

    it('inserts the SegmentProfile at the chosen gap and focuses its Segment boundary', async () => {
      await insertAt(1, '250', 'Neuhof');

      const ids = store.segmentProfiles().map((segmentProfile) => segmentProfile.segmentProfileId);
      expect(ids).toEqual(['SP_1', expect.stringMatching(/^SP_[A-Za-z0-9]{20}$/), 'SP_2']);
      expect(store.segmentProfiles()[1]).toMatchObject({ name: 'Neuhof', length: 250 });
      expect(page.querySelector('app-segment-profile-form')).toBeNull();
      await vi.waitFor(() =>
        expect(document.activeElement?.getAttribute('aria-label')).toBe(
          `Segment boundary ${ids[1]}, Neuhof, 250 m`,
        ),
      );
    });

    it('inserts above the first and below the last Segment boundary', async () => {
      await insertAt(0, '100');
      await insertAt(3, '200');

      const lengths = store
        .segmentProfiles()
        .map((segmentProfile) => segmentProfile.resolved && segmentProfile.length);
      expect(lengths).toEqual([100, 1000, 500, 200]);
    });

    it('offers Remove only on a SegmentProfile inserted in this session', async () => {
      expect(removeButtons()).toHaveLength(0);

      await insertAt(2, '100');

      expect(
        Array.from(page.querySelectorAll('app-segment-boundary'), (boundary) =>
          boundary.querySelector('.remove') ? 'removable' : 'fixed',
        ),
      ).toEqual(['fixed', 'fixed', 'removable']);
    });

    it('offers no Remove when its JourneyPoints cannot move to the SegmentProfile above', async () => {
      await store.upload([
        new File([TWO_JOURNEY_PROFILE], 'SFERA_JP.xml'),
        new File([SEGMENT_PROFILE.replace(' SP_Length="1000"', '')], 'SFERA_SP.xml'),
        new File([SECOND], 'SFERA_SP_2.xml'),
      ]);
      await fixture.whenStable();
      await insertAt(1, '100');
      store.moveSegmentBoundary(1, -1);
      await fixture.whenStable();
      const before = store.segmentProfiles();

      expect(removeButtons()).toHaveLength(0);
      expect(store.segmentProfiles()).toEqual(before);
    });

    it('removes an empty inserted SegmentProfile without a dialog', async () => {
      await insertAt(1, '100');

      removeButtons()[0].click();
      await fixture.whenStable();

      expect(
        store.segmentProfiles().map((segmentProfile) => segmentProfile.segmentProfileId),
      ).toEqual(['SP_1', 'SP_2']);
      expect(page.querySelector<HTMLElement & { isOpen: boolean }>('sbb-dialog')?.isOpen).toBe(
        false,
      );
    });

    it('asks before removing one with JourneyPoints, and moves them to the SegmentProfile above', async () => {
      await insertAt(1, '100');
      const id = store.segmentProfiles()[1].segmentProfileId;
      store.moveSegmentBoundary(1, -1);
      await fixture.whenStable();

      removeButtons()[0].click();
      await fixture.whenStable();
      const dialogs = Array.from(
        page.querySelectorAll<HTMLElement & { isOpen: boolean }>('sbb-dialog'),
      );
      await vi.waitFor(() => expect(dialogs.some((dialog) => dialog.isOpen)).toBe(true));
      const open = dialogs.find((dialog) => dialog.isOpen)!;
      expect(open.querySelector('sbb-dialog-title')?.textContent?.trim()).toBe(
        `Remove ${id}? Its 1 JourneyPoint moves to SP_1.`,
      );
      expect(store.segmentProfiles()).toHaveLength(3);

      open.querySelector<HTMLElement>('sbb-dialog-actions sbb-button')!.click();
      await vi.waitFor(() => expect(store.segmentProfiles()).toHaveLength(2));
      await fixture.whenStable();

      expect(store.journeyPoints().map((point) => point.segmentProfileId)).toEqual([
        'SP_1',
        'SP_1',
      ]);
      expect(page.querySelector('[aria-live="polite"]')?.textContent).toBe(
        `Removed ${id}. 1 JourneyPoint moved to SP_1`,
      );
    });
  });
});
