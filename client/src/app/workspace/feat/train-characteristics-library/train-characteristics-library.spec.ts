import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WorkspaceStore } from '../../data-access';
import { TrainCharacteristicsLibrary } from './train-characteristics-library';

async function render(): Promise<{
  fixture: ComponentFixture<TrainCharacteristicsLibrary>;
  page: HTMLElement;
  store: WorkspaceStore;
}> {
  await TestBed.configureTestingModule({
    imports: [TrainCharacteristicsLibrary],
    providers: [WorkspaceStore],
  }).compileComponents();

  const fixture = TestBed.createComponent(TrainCharacteristicsLibrary);
  await fixture.whenStable();
  return {
    fixture,
    page: fixture.nativeElement,
    store: TestBed.inject(WorkspaceStore),
  };
}

function setValue(page: HTMLElement, name: string, value: string): void {
  const field = page.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!field) throw new Error(`Expected input named ${name}`);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

function clickButton(page: HTMLElement, label: string): void {
  const buttons = Array.from(page.querySelectorAll<HTMLElement>('sbb-button, sbb-mini-button'));
  const target = buttons.find((button) => button.textContent?.trim() === label);
  if (!target) throw new Error(`Expected button labelled "${label}"`);
  target.click();
}

describe('TrainCharacteristicsLibrary', () => {
  it('shows an empty state before any entries are added', async () => {
    const { page } = await render();
    expect(page.textContent).toContain('No Train Characteristics defined');
  });

  it('adds TrainCharacteristics through the inline editor', async () => {
    const { fixture, page, store } = await render();

    clickButton(page, 'Add Train Characteristics');
    await fixture.whenStable();

    setValue(page, 'tc-id', 'tc-1');
    setValue(page, 'tc-major', '01');
    setValue(page, 'tc-minor', '002');
    setValue(page, 'tc-date', '2026-01-15T00:00:00Z');
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.trainCharacteristics()).toEqual([
      {
        id: 'tc-1',
        majorVersion: '01',
        minorVersion: '002',
        datePublished: '2026-01-15T00:00:00Z',
      },
    ]);
  });

  it('refuses to save without TC_ID', async () => {
    const { fixture, page, store } = await render();

    clickButton(page, 'Add Train Characteristics');
    await fixture.whenStable();
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.trainCharacteristics()).toEqual([]);
    expect(page.textContent).toContain('TC_ID is required');
  });

  it('edits identity fields without touching the opaque payload', async () => {
    const { fixture, page, store } = await render();
    const opaque = [
      {
        kind: 'element' as const,
        name: 'TC_Features',
        attributes: [],
        children: [],
      },
    ];
    store.addTrainCharacteristics({
      id: 'tc-1',
      majorVersion: '01',
      minorVersion: '001',
      opaqueChildren: opaque,
    });
    await fixture.whenStable();

    const editButton = page.querySelector<HTMLElement>(
      'sbb-mini-button[aria-label="Edit Train Characteristics"]',
    );
    editButton?.click();
    await fixture.whenStable();

    setValue(page, 'tc-minor', '002');
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.trainCharacteristics()[0].minorVersion).toBe('002');
    expect(store.trainCharacteristics()[0].opaqueChildren).toEqual(opaque);
  });

  it('disables deletion when still referenced', async () => {
    const { fixture, page, store } = await render();
    store.addTrainCharacteristics({ id: 'tc-1' });
    store.appendSegmentProfileReference('sp-1');
    store.addTrainCharacteristicsRef(0, { targetId: 'tc-1' });
    await fixture.whenStable();

    const deleteButton = page.querySelector<HTMLElement>(
      'sbb-mini-button[aria-label^="Delete Train Characteristics"]',
    );
    expect(deleteButton?.getAttribute('aria-label')).toContain('still referenced');
    expect(deleteButton?.getAttribute('disabled')).not.toBeNull();
  });

  it('removes TrainCharacteristics with zero references', async () => {
    const { fixture, page, store } = await render();
    store.addTrainCharacteristics({ id: 'tc-1' });
    await fixture.whenStable();

    const deleteButton = page.querySelector<HTMLElement>(
      'sbb-mini-button[aria-label="Delete Train Characteristics"]',
    );
    deleteButton?.click();
    await fixture.whenStable();

    expect(store.trainCharacteristics()).toEqual([]);
  });
});
