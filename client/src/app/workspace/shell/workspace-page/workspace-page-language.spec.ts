import { ComponentFixture, TestBed } from '@angular/core/testing';
import { page as browser } from 'vitest/browser';
import { LANGUAGE_STORAGE_KEY } from '../../../shared/util';
import { WorkspaceStore } from '../../data-access';
import { WorkspacePage } from './workspace-page';

const JOURNEY_PROFILE = `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile>
  <SegmentProfileReference SP_ID="SP_1" SP_VersionMajor="1" SP_VersionMinor="0">
    <TimingPointConstraints TP_StopSkipPass="Passing_Point">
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
      <SignalFunction>entry</SignalFunction>
      <SignalFunction>advance</SignalFunction>
      <SignalPhysicalCharacteristics visualIdentifier="A400"/>
    </Signal>
    <Signal>
      <Signal_ID signal_ID_Physical="S2" location="600"/>
      <SignalPhysicalCharacteristics visualIdentifier="B600"/>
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

describe('WorkspacePage language', () => {
  let fixture: ComponentFixture<WorkspacePage>;
  let page: HTMLElement;
  const initialLang = document.documentElement.lang;

  async function start(): Promise<void> {
    await browser.viewport(1440, 900);
    await TestBed.configureTestingModule({ imports: [WorkspacePage] }).compileComponents();
    fixture = TestBed.createComponent(WorkspacePage);
    page = fixture.nativeElement;
    await fixture.whenStable();
  }

  afterEach(() => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    document.documentElement.lang = initialLang;
  });

  function languageButton(): HTMLElement {
    return page.querySelector<HTMLElement>('app-language-select sbb-header-button')!;
  }

  function languageOptions(): HTMLElement[] {
    return Array.from(page.querySelectorAll<HTMLElement>('app-language-select sbb-menu-button'));
  }

  async function choose(name: string): Promise<void> {
    languageOptions()
      .find((option) => option.textContent?.trim() === name)
      ?.click();
    await fixture.whenStable();
  }

  function viewLabels(): (string | null)[] {
    return Array.from(page.querySelectorAll('sbb-icon-sidebar-button'), (entry) =>
      entry.getAttribute('aria-label'),
    );
  }

  async function uploadJourneyFileSet(): Promise<void> {
    const store = fixture.debugElement.injector.get(WorkspaceStore);
    await store.stageUpload([
      new File([JOURNEY_PROFILE], 'SFERA_JP.xml'),
      new File([SEGMENT_PROFILE], 'SFERA_SP.xml'),
    ]);
    await store.confirmUpload();
    await fixture.whenStable();
  }

  /** What each Row of the JourneyView says: its texts in document order, with single spaces. */
  function rowTexts(): string[] {
    return Array.from(page.querySelectorAll('app-journey-row'), (row) => {
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      const texts: string[] = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        texts.push(node.textContent ?? '');
      }
      return texts.join(' ').replace(/\s+/g, ' ').trim();
    });
  }

  it('offers the four languages in the header, each under its own name', async () => {
    await start();

    expect(page.querySelector('sbb-header app-language-select')).not.toBeNull();
    expect(languageOptions().map((option) => option.textContent?.trim())).toEqual([
      'Deutsch',
      'Français',
      'Italiano',
      'English',
    ]);
    expect(languageButton().textContent?.trim()).toBe('English');
    expect(languageButton().getAttribute('aria-label')).toBe('Language: English');
  });

  it('shows the workspace in the language the user chooses and marks it as current', async () => {
    await start();

    await choose('Deutsch');

    expect(viewLabels()).toEqual([
      'Datei-Explorer',
      'Fahrordnungsansicht',
      'Prüfen und exportieren',
    ]);
    expect(page.querySelector('app-file-explorer')?.textContent).toContain('Neue Fahrordnung');
    expect(languageButton().textContent?.trim()).toBe('Deutsch');
    expect(languageButton().getAttribute('aria-label')).toBe('Sprache: Deutsch');
    expect(
      languageOptions()
        .filter((option) => option.getAttribute('aria-current') === 'true')
        .map((option) => option.textContent?.trim()),
    ).toEqual(['Deutsch']);
    expect(document.documentElement.lang).toBe('de');
  });

  it('switches from one language to another without a reload', async () => {
    await start();

    await choose('Français');
    expect(viewLabels()[0]).toBe('Explorateur de fichiers');

    await choose('Italiano');
    expect(viewLabels()[0]).toBe('Esplora file');

    await choose('English');
    expect(viewLabels()[0]).toBe('File explorer');
  });

  it('starts in the language the user chose earlier, whatever the browser prefers', async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'it');

    await start();

    expect(languageButton().textContent?.trim()).toBe('Italiano');
    expect(viewLabels()).toContain('Vista dell’orario di marcia');
  });

  it('shows the terms of das_client on a Row, and a Signal function without one as in the file', async () => {
    await start();
    await uploadJourneyFileSet();

    await choose('Deutsch');

    expect(rowTexts()).toEqual([
      'Alpwil bearbeiten Alpwil AW Durchfahrt',
      'A400 bearbeiten Einfahrsignal / advance A400',
      'B600 bearbeiten (keine Funktion) B600',
    ]);
    expect(page.querySelector('app-journey-view .count')?.textContent).toBe(
      '1 Betriebspunkt · 2 Signale',
    );
  });

  it('says in every language that a Signal has no function', async () => {
    await start();
    await uploadJourneyFileSet();
    const note = () => rowTexts()[2];

    expect(note()).toBe('Edit B600 (no function) B600');

    await choose('Deutsch');
    expect(note()).toBe('B600 bearbeiten (keine Funktion) B600');

    await choose('Français');
    expect(note()).toBe('Modifier B600 (sans fonction) B600');

    await choose('Italiano');
    expect(note()).toBe('Modifica B600 (senza funzione) B600');
  });

  it('shows the chips of an open Signal form in the language the user switches to', async () => {
    await start();
    await uploadJourneyFileSet();
    page.querySelectorAll<HTMLElement>('app-journey-row button')[1].click();
    await fixture.whenStable();
    const chips = () =>
      Array.from(page.querySelectorAll('app-signal-form sbb-chip'), (chip) =>
        chip.textContent?.trim(),
      );
    expect(chips()).toEqual(['entry', 'advance']);

    await choose('Deutsch');
    expect(chips()).toEqual(['Einfahrsignal', 'advance']);

    await choose('Italiano');
    expect(chips()).toEqual(['Segnale d’entrata', 'advance']);
  });

  it('keeps the XSD names of the Signal functions in English', async () => {
    await start();
    await uploadJourneyFileSet();

    expect(rowTexts()[1]).toBe('Edit A400 entry / advance A400');
  });
});
