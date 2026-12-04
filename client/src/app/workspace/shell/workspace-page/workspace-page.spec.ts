import { ComponentFixture, TestBed } from '@angular/core/testing';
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
    ).toEqual(['Importieren', 'Bearbeiten', 'Exportieren']);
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
      return Array.from(page.querySelectorAll<HTMLElement>('ol.card-list > li'));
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

    it('changes nothing when the user aborts the placement', async () => {
      await placeSignal('P9');

      button('sbb-secondary-button', 'Abort').click();
      await fixture.whenStable();

      expect(page.querySelector('li.ghost')).toBeNull();
      expect(store.journeyPoints()).toHaveLength(2);
    });
  });
});
