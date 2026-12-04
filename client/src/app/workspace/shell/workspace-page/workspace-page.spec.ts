import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FixtureStore, WorkspaceStore } from '../../data-access';
import { WorkspacePage } from './workspace-page';

async function render(): Promise<{
  fixture: ComponentFixture<WorkspacePage>;
  page: HTMLElement;
  fixtureStore: FixtureStore;
  workspaceStore: WorkspaceStore;
}> {
  await TestBed.configureTestingModule({ imports: [WorkspacePage] }).compileComponents();
  const fixture = TestBed.createComponent(WorkspacePage);
  await fixture.whenStable();
  return {
    fixture,
    page: fixture.nativeElement,
    fixtureStore: fixture.componentRef.injector.get(FixtureStore),
    workspaceStore: fixture.componentRef.injector.get(WorkspaceStore),
  };
}

function toggleView(page: HTMLElement, value: 'fixture' | 'advanced'): void {
  const toggle = page.querySelector<HTMLElement>('sbb-toggle');
  if (!toggle) throw new Error('Expected view toggle');
  // Lyne toggles emit native change events with a `value` property on the host.
  (toggle as unknown as { value: string }).value = value;
  toggle.dispatchEvent(new Event('change', { bubbles: true }));
  // Fall back to a ngModelChange event for the custom-value accessor in tests.
  toggle.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: value }));
}

describe('WorkspacePage composition', () => {
  it('shows the unified empty state on first load', async () => {
    const { page } = await render();

    expect(page.textContent).toContain('No journey loaded');
    expect(page.querySelector('app-train-config')).toBeNull();
    expect(page.querySelector('app-timeline-editor')).toBeNull();
    expect(page.querySelector('app-status-bar')).not.toBeNull();
    expect(page.querySelector('app-context-bar')).not.toBeNull();
  });

  it('reveals the guided panels once a timeline point exists', async () => {
    const { fixture, page, fixtureStore } = await render();
    fixtureStore.addTimelinePoint({
      kind: 'servicePoint',
      kilometre: [0],
      abbreviation: 'Olten',
    });
    await fixture.whenStable();

    expect(page.querySelector('app-timeline-editor')).not.toBeNull();
    expect(page.querySelector('app-point-inspector')).not.toBeNull();
    expect(page.querySelector('app-segments-editor')).not.toBeNull();
  });

  it('switches to Full SFERA and exposes the three SFERA tabs', async () => {
    const { fixture, page, fixtureStore } = await render();

    // Make the fixture projectable so the switch succeeds.
    fixtureStore.updateTrainConfig({
      trainIdentification: {
        otn: { company: '1085', operationalTrainNumber: '1513', startDate: '2024-01-01' },
      },
    });
    fixtureStore.addTimelinePoint({
      kind: 'servicePoint',
      kilometre: [0],
      abbreviation: 'Olten',
    });
    await fixture.whenStable();

    toggleView(page, 'advanced');
    await fixture.whenStable();

    expect(page.querySelector('sbb-tab-group')).not.toBeNull();
    expect(page.querySelector('app-route-editor')).not.toBeNull();
    expect(page.querySelector('app-segment-profile-library')).not.toBeNull();
    expect(page.querySelector('app-train-characteristics-library')).not.toBeNull();
  });

  it('round-trips a simple fixture through a mode switch', async () => {
    const { fixture, page, fixtureStore } = await render();

    fixtureStore.updateTrainConfig({
      trainIdentification: {
        otn: { company: '1085', operationalTrainNumber: '1513', startDate: '2024-01-01' },
      },
    });
    fixtureStore.addTimelinePoint({
      kind: 'servicePoint',
      kilometre: [0],
      abbreviation: 'Olten',
    });
    fixtureStore.addTimelinePoint({
      kind: 'servicePoint',
      kilometre: [10],
      abbreviation: 'Aarau',
    });
    await fixture.whenStable();

    toggleView(page, 'advanced');
    await fixture.whenStable();
    toggleView(page, 'fixture');
    await fixture.whenStable();

    expect(fixtureStore.timeline().map((point) => point.kind)).toEqual([
      'servicePoint',
      'servicePoint',
    ]);
    expect(fixtureStore.trainConfig().trainIdentification.otn.operationalTrainNumber).toBe('1513');
  });

  it('refuses to switch to Full SFERA when the fixture cannot be projected', async () => {
    const { fixture, page, fixtureStore } = await render();

    // Leading intermediate point is a ProjectionError.
    fixtureStore.addTimelinePoint({ kind: 'signal', kilometre: [0] });
    await fixture.whenStable();

    toggleView(page, 'advanced');
    await fixture.whenStable();

    expect(page.textContent).toContain('Cannot switch to Full SFERA');
    expect(page.querySelector('sbb-tab-group')).toBeNull();
  });
});
