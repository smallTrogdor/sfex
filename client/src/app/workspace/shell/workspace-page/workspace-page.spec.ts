import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
      providers: [provideRouter([])],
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

  it('shows a card per row of the uploaded Journey and edits the selected one', async () => {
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

    expect(store.rows()[0]).toMatchObject({ name: 'Alpwil Dorf' });
    expect(page.querySelector('app-journey-card sbb-title')?.textContent).toBe('Alpwil Dorf');
  });
});
