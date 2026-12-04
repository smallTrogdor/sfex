import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { TimelinePointId } from '../../domain';
import { FixtureStore, projectFixtureToSfera } from '../../data-access';
import { SegmentsEditor } from './segments-editor';

async function render(): Promise<{
  fixture: ComponentFixture<SegmentsEditor>;
  page: HTMLElement;
  store: FixtureStore;
}> {
  await TestBed.configureTestingModule({
    imports: [SegmentsEditor],
    providers: [FixtureStore],
  }).compileComponents();

  const fixture = TestBed.createComponent(SegmentsEditor);
  await fixture.whenStable();
  return {
    fixture,
    page: fixture.nativeElement,
    store: TestBed.inject(FixtureStore),
  };
}

function setSelect(page: HTMLElement, name: string, value: string): void {
  const field = page.querySelector<HTMLSelectElement>(`[name="${name}"]`);
  if (!field) throw new Error(`Expected select named ${name}`);
  field.value = value;
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

function setInput(page: HTMLElement, name: string, value: string): void {
  const field = page.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!field) throw new Error(`Expected input named ${name}`);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

function clickAdd(page: HTMLElement, panelLabel: string): void {
  const panels = Array.from(page.querySelectorAll<HTMLElement>('app-panel'));
  const panel = panels.find((candidate) =>
    candidate.querySelector('.app-panel__title')?.textContent?.trim().startsWith(panelLabel),
  );
  if (!panel) throw new Error(`Expected panel labelled "${panelLabel}"`);
  const add = panel.querySelector<HTMLElement>('sbb-secondary-button');
  if (!add) throw new Error(`Expected Add button in panel "${panelLabel}"`);
  add.click();
}

function clickMenuItem(page: HTMLElement, label: string): void {
  const buttons = Array.from(page.querySelectorAll<HTMLElement>('sbb-menu-button'));
  const target = buttons.find((button) => button.textContent?.trim().startsWith(label));
  if (!target) throw new Error(`Expected menu button labelled "${label}"`);
  target.click();
}

function clickButton(page: HTMLElement, label: string): void {
  const buttons = Array.from(
    page.querySelectorAll<HTMLElement>('sbb-button, sbb-secondary-button, sbb-mini-button'),
  );
  const target = buttons.find((button) => button.textContent?.trim() === label);
  if (!target) throw new Error(`Expected button labelled "${label}"`);
  target.click();
}

async function seedTimeline(store: FixtureStore): Promise<{
  olten: TimelinePointId;
  aarau: TimelinePointId;
  lenzburg: TimelinePointId;
}> {
  const olten = store.addTimelinePoint({
    kind: 'servicePoint',
    kilometre: [0],
    abbreviation: 'Olten',
  });
  const aarau = store.addTimelinePoint({
    kind: 'servicePoint',
    kilometre: [10],
    abbreviation: 'Aarau',
  });
  const lenzburg = store.addTimelinePoint({
    kind: 'servicePoint',
    kilometre: [20],
    abbreviation: 'Lenzburg',
  });
  return { olten, aarau, lenzburg };
}

describe('SegmentsEditor', () => {
  it('shows empty states and the "add at least two points" hint before any point exists', async () => {
    const { page } = await render();

    expect(page.textContent).toContain('No additional speed restrictions');
    expect(page.textContent).toContain('No bracket stations');
    expect(page.textContent).toContain('Add at least two timeline points first');
  });

  it('adds an ASR between two service points through the panel Add button', async () => {
    const { fixture, page, store } = await render();
    const { olten, aarau } = await seedTimeline(store);
    await fixture.whenStable();

    clickAdd(page, 'Speed restrictions');
    await fixture.whenStable();
    setSelect(page, 'asr-draft-start', olten);
    setSelect(page, 'asr-draft-end', aarau);
    setInput(page, 'asr-draft-speed', '40');
    setInput(page, 'asr-draft-reason', 'maintenance');
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.segments()).toEqual([
      {
        kind: 'additionalSpeedRestriction',
        startPointId: olten,
        endPointId: aarau,
        speed: 40,
        reason: 'maintenance',
      },
    ]);
  });

  it('saves an ASR with an omitted speed after clearing the numeric input', async () => {
    const { fixture, page, store } = await render();
    const { olten, aarau } = await seedTimeline(store);
    await fixture.whenStable();

    clickAdd(page, 'Speed restrictions');
    await fixture.whenStable();
    setSelect(page, 'asr-draft-start', olten);
    setSelect(page, 'asr-draft-end', aarau);
    setInput(page, 'asr-draft-speed', '40');
    setInput(page, 'asr-draft-speed', '');
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.segments()[0]).toMatchObject({ startPointId: olten, endPointId: aarau });
    expect(store.segments()[0]).toHaveProperty('speed', undefined);
  });

  it('saves speed restrictions and bracket stations on an imported document', async () => {
    const { fixture, page, store } = await render();
    const { olten, aarau } = await seedTimeline(store);
    const baseline = structuredClone(store.snapshot());
    const projected = projectFixtureToSfera(baseline);
    store.replaceFixture({
      ...baseline,
      trainConfig: {
        ...baseline.trainConfig,
        sourceDocument: {
          baseline,
          journey: {
            ...projected,
            segmentProfiles: [...projected.segmentProfiles],
            trainCharacteristics: [...projected.trainCharacteristics],
          },
        },
      },
    });
    await fixture.whenStable();

    clickAdd(page, 'Speed restrictions');
    await fixture.whenStable();
    setSelect(page, 'asr-draft-start', olten);
    setSelect(page, 'asr-draft-end', aarau);
    setInput(page, 'asr-draft-speed', '40');
    clickButton(page, 'Save');
    await fixture.whenStable();
    clickAdd(page, 'Bracket stations');
    await fixture.whenStable();
    setSelect(page, 'bracket-draft-start', olten);
    setSelect(page, 'bracket-draft-end', aarau);
    clickButton(page, 'Save');
    await fixture.whenStable();
    expect(store.segments()).toEqual([
      {
        kind: 'additionalSpeedRestriction',
        startPointId: olten,
        endPointId: aarau,
        speed: 40,
        reason: undefined,
      },
      { kind: 'bracketStation', startPointId: olten, endPointId: aarau },
    ]);
    store.updateSegment(0, { speed: 60 });
    store.removeSegment(1);
    expect(store.segments()).toHaveLength(1);
    expect(store.segments()[0]).toMatchObject({ speed: 60 });
  });

  it('refuses to save an ASR when the end point comes before the start', async () => {
    const { fixture, page, store } = await render();
    const { olten, aarau } = await seedTimeline(store);
    await fixture.whenStable();

    clickAdd(page, 'Speed restrictions');
    await fixture.whenStable();
    setSelect(page, 'asr-draft-start', aarau);
    setSelect(page, 'asr-draft-end', olten);
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.segments()).toEqual([]);
    expect(page.textContent).toContain('End point must come after the start point');
  });

  it('renders saved ASRs as summary rows and edits them from the overflow menu', async () => {
    const { fixture, page, store } = await render();
    const { olten, aarau } = await seedTimeline(store);
    store.addSegment({
      kind: 'additionalSpeedRestriction',
      startPointId: olten,
      endPointId: aarau,
      speed: 40,
    });
    await fixture.whenStable();

    const summary = page.querySelector('.segments-editor__summary-text');
    expect(summary?.textContent).toContain('Olten');
    expect(summary?.textContent).toContain('Aarau');
    expect(summary?.textContent).toContain('40 km/h');

    clickMenuItem(page, 'Edit');
    await fixture.whenStable();

    setInput(page, 'asr-speed-0', '60');
    await fixture.whenStable();

    const segment = store.segments()[0];
    expect(segment.kind).toBe('additionalSpeedRestriction');
    if (segment.kind !== 'additionalSpeedRestriction') throw new Error('expected ASR');
    expect(segment.speed).toBe(60);
  });

  it('deletes an ASR via the overflow menu', async () => {
    const { fixture, page, store } = await render();
    const { olten, aarau } = await seedTimeline(store);
    store.addSegment({
      kind: 'additionalSpeedRestriction',
      startPointId: olten,
      endPointId: aarau,
      speed: 40,
    });
    await fixture.whenStable();

    clickMenuItem(page, 'Delete');
    await fixture.whenStable();

    expect(store.segments()).toEqual([]);
  });

  it('adds a bracket station segment', async () => {
    const { fixture, page, store } = await render();
    const { olten, lenzburg } = await seedTimeline(store);
    await fixture.whenStable();

    clickAdd(page, 'Bracket stations');
    await fixture.whenStable();
    setSelect(page, 'bracket-draft-start', olten);
    setSelect(page, 'bracket-draft-end', lenzburg);
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.segments()).toEqual([
      { kind: 'bracketStation', startPointId: olten, endPointId: lenzburg },
    ]);
  });

  it('keeps segment endpoints after a timeline reorder', async () => {
    const { fixture, store } = await render();
    const { olten, aarau } = await seedTimeline(store);
    store.addSegment({
      kind: 'additionalSpeedRestriction',
      startPointId: olten,
      endPointId: aarau,
      speed: 40,
    });
    await fixture.whenStable();

    store.reorderTimelinePoint(olten, 2);
    await fixture.whenStable();

    const segment = store.segments()[0];
    expect(segment.startPointId).toBe(olten);
    expect(segment.endPointId).toBe(aarau);
  });
});
