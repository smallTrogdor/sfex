import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WorkspaceStore } from '../../data-access';
import { RouteEditor } from './route-editor';

async function render(): Promise<{
  fixture: ComponentFixture<RouteEditor>;
  page: HTMLElement;
  store: WorkspaceStore;
}> {
  await TestBed.configureTestingModule({
    imports: [RouteEditor],
    providers: [WorkspaceStore],
  }).compileComponents();

  const fixture = TestBed.createComponent(RouteEditor);
  await fixture.whenStable();
  return {
    fixture,
    page: fixture.nativeElement,
    store: TestBed.inject(WorkspaceStore),
  };
}

function clickLabel(page: HTMLElement, label: string): void {
  const all = Array.from(page.querySelectorAll<HTMLElement>('sbb-button, sbb-secondary-button'));
  const target = all.find((button) => button.textContent?.trim() === label);
  if (!target) throw new Error(`Expected button labelled "${label}"`);
  target.click();
}

function clickAria(page: HTMLElement, aria: string, index = 0): void {
  const all = Array.from(
    page.querySelectorAll<HTMLElement>(`sbb-mini-button[aria-label="${aria}"]`),
  );
  const target = all[index];
  if (!target) throw new Error(`Expected sbb-mini-button[${aria}] #${index}`);
  target.click();
}

function setValueByName(page: HTMLElement, name: string, value: string): void {
  const input = page.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) throw new Error(`Expected input named ${name}`);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('RouteEditor', () => {
  it('starts in the empty state and appends the first SPR from the empty state', async () => {
    const { fixture, page, store } = await render();
    expect(page.textContent).toContain('Start a Journey Profile');

    store.addSegmentProfile({ id: 'sp-1' });
    await fixture.whenStable();

    clickLabel(page, 'Start a Journey Profile');
    await fixture.whenStable();

    expect(store.segmentProfileReferences()).toEqual([
      { targetId: 'sp-1', trainCharacteristicsRefs: [] },
    ]);
  });

  it('changes the SP target through the inline select', async () => {
    const { fixture, page, store } = await render();
    store.addSegmentProfile({ id: 'sp-1' });
    store.addSegmentProfile({ id: 'sp-2' });
    store.appendSegmentProfileReference('sp-1');
    await fixture.whenStable();

    const select = page.querySelector<HTMLSelectElement>(
      'select[aria-label="Target Segment Profile"]',
    );
    if (!select) throw new Error('Expected target select');
    select.value = 'sp-2';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();

    expect(store.segmentProfileReferences()[0].targetId).toBe('sp-2');
  });

  it('adds a TrainCharacteristicsRef through the expanded editor', async () => {
    const { fixture, page, store } = await render();
    store.addTrainCharacteristics({ id: 'tc-1' });
    store.appendSegmentProfileReference('sp-1');
    await fixture.whenStable();

    clickLabel(page, 'Add TrainCharacteristicsRef');
    await fixture.whenStable();

    setValueByName(page, 'tcref-id', 'tc-1');
    setValueByName(page, 'tcref-location', '12.345');
    clickLabel(page, 'Save');
    await fixture.whenStable();

    expect(store.segmentProfileReferences()[0].trainCharacteristicsRefs).toEqual([
      { targetId: 'tc-1', location: '12.345' },
    ]);
  });

  it('removes a TrainCharacteristicsRef', async () => {
    const { fixture, page, store } = await render();
    store.appendSegmentProfileReference('sp-1');
    store.addTrainCharacteristicsRef(0, { targetId: 'tc-1' });
    await fixture.whenStable();

    // Expand the SPR.
    const expand = page.querySelector<HTMLButtonElement>('button[aria-expanded="false"]');
    expand?.click();
    await fixture.whenStable();

    clickAria(page, 'Remove TrainCharacteristicsRef');
    await fixture.whenStable();

    expect(store.segmentProfileReferences()[0].trainCharacteristicsRefs).toEqual([]);
  });

  it('reorders SegmentProfileReferences with the move buttons', async () => {
    const { fixture, page, store } = await render();
    store.appendSegmentProfileReference('sp-1');
    store.appendSegmentProfileReference('sp-2');
    store.appendSegmentProfileReference('sp-3');
    await fixture.whenStable();

    clickAria(page, 'Move reference later', 0);
    await fixture.whenStable();

    expect(store.segmentProfileReferences().map((r) => r.targetId)).toEqual([
      'sp-2',
      'sp-1',
      'sp-3',
    ]);
  });

  it('preserves opaque child elements when editing identity fields on a loaded SPR', async () => {
    const { fixture, page, store } = await render();
    const opaqueChildren = [
      {
        kind: 'element' as const,
        name: 'TemporaryConstraints',
        attributes: [{ name: 'startEndQualifier', value: 'section' }],
        children: [],
      },
    ];
    store.replaceJourney({
      journeyProfile: {
        segmentProfileReferences: [
          {
            targetId: 'sp-1',
            majorVersion: '01',
            trainCharacteristicsRefs: [],
            opaqueChildren,
          },
        ],
      },
      segmentProfiles: [{ id: 'sp-1' }, { id: 'sp-2' }],
      trainCharacteristics: [],
    });
    await fixture.whenStable();

    const select = page.querySelector<HTMLSelectElement>(
      'select[aria-label="Target Segment Profile"]',
    );
    if (!select) throw new Error('Expected target select');
    select.value = 'sp-2';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();

    const stored = store.segmentProfileReferences()[0];
    expect(stored.targetId).toBe('sp-2');
    expect(stored.majorVersion).toBe('01');
    expect(stored.opaqueChildren).toEqual(opaqueChildren);
  });
});
