import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WorkspaceStore } from '../../data-access';
import { SegmentProfileLibrary } from './segment-profile-library';

async function render(): Promise<{
  fixture: ComponentFixture<SegmentProfileLibrary>;
  page: HTMLElement;
  store: WorkspaceStore;
}> {
  await TestBed.configureTestingModule({
    imports: [SegmentProfileLibrary],
    providers: [WorkspaceStore],
  }).compileComponents();

  const fixture = TestBed.createComponent(SegmentProfileLibrary);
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

describe('SegmentProfileLibrary', () => {
  it('shows an empty state and nothing to delete initially', async () => {
    const { page } = await render();
    expect(page.textContent).toContain('No Segment Profiles defined');
    expect(page.querySelectorAll('tbody tr').length).toBe(1);
  });

  it('adds a SegmentProfile through the inline editor', async () => {
    const { fixture, page, store } = await render();

    clickButton(page, 'Add Segment Profile');
    await fixture.whenStable();

    setValue(page, 'sp-id', 'sp-1');
    setValue(page, 'sp-major', '01');
    setValue(page, 'sp-minor', '002');
    setValue(page, 'sp-name', 'Bern — Thun');
    setValue(page, 'sp-length', '31000');
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.segmentProfiles()).toEqual([
      {
        id: 'sp-1',
        majorVersion: '01',
        minorVersion: '002',
        name: 'Bern — Thun',
        lengthMeters: 31000,
      },
    ]);
  });

  it('requires SP_ID before saving', async () => {
    const { fixture, page, store } = await render();

    clickButton(page, 'Add Segment Profile');
    await fixture.whenStable();
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.segmentProfiles()).toEqual([]);
    expect(page.textContent).toContain('SP_ID is required');
  });

  it('edits an existing SegmentProfile through the row editor', async () => {
    const { fixture, page, store } = await render();
    store.addSegmentProfile({ id: 'sp-1', majorVersion: '01', minorVersion: '001' });
    await fixture.whenStable();

    const editButton = page.querySelector<HTMLElement>(
      'sbb-mini-button[aria-label="Edit Segment Profile"]',
    );
    editButton?.click();
    await fixture.whenStable();

    setValue(page, 'sp-minor', '002');
    setValue(page, 'sp-name', 'Updated');
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.segmentProfiles()).toEqual([
      { id: 'sp-1', majorVersion: '01', minorVersion: '002', name: 'Updated' },
    ]);
  });

  it('disables deletion for a referenced SegmentProfile and surfaces the guard', async () => {
    const { fixture, page, store } = await render();
    store.addSegmentProfile({ id: 'sp-1' });
    store.appendSegmentProfileReference('sp-1');
    await fixture.whenStable();

    const deleteButton = page.querySelector<HTMLElement & { disabled?: boolean }>(
      'sbb-mini-button[aria-label^="Delete Segment Profile"]',
    );
    expect(deleteButton?.getAttribute('aria-label')).toContain('still referenced');
    expect(deleteButton?.getAttribute('disabled')).not.toBeNull();
  });

  it('removes a SegmentProfile with zero references', async () => {
    const { fixture, page, store } = await render();
    store.addSegmentProfile({ id: 'sp-1' });
    await fixture.whenStable();

    const deleteButton = page.querySelector<HTMLElement>(
      'sbb-mini-button[aria-label="Delete Segment Profile"]',
    );
    deleteButton?.click();
    await fixture.whenStable();

    expect(store.segmentProfiles()).toEqual([]);
  });
});
