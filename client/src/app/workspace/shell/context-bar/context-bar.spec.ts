import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  EditorModeService,
  FixtureStore,
  FixtureValidator,
  LintRunner,
  WorkspaceStore,
  type EditorMode,
} from '../../data-access';
import { ContextBar } from './context-bar';

async function render(): Promise<{
  fixture: ComponentFixture<ContextBar>;
  page: HTMLElement;
  store: FixtureStore;
  mode: EditorModeService;
  validator: FixtureValidator;
}> {
  await TestBed.configureTestingModule({
    imports: [ContextBar],
    providers: [WorkspaceStore, FixtureStore, FixtureValidator, LintRunner, EditorModeService],
  }).compileComponents();
  const fixture = TestBed.createComponent(ContextBar);
  fixture.detectChanges();
  await fixture.whenStable();
  return {
    fixture,
    page: fixture.nativeElement,
    store: TestBed.inject(FixtureStore),
    mode: TestBed.inject(EditorModeService),
    validator: TestBed.inject(FixtureValidator),
  };
}

describe('ContextBar', () => {
  it('shows "Untitled journey" and "Valid" when the fixture is empty', async () => {
    const { page, validator, fixture } = await render();
    await validator.runNow();
    fixture.detectChanges();

    expect(page.textContent).toContain('Untitled journey');
    expect(page.textContent).toContain('Valid');
  });

  it('summarises the OTN into an identity chip', async () => {
    const { fixture, page, store } = await render();
    store.updateTrainConfig({
      trainIdentification: {
        otn: { company: '1085', operationalTrainNumber: '1513', startDate: '2024-01-01' },
      },
    });
    fixture.detectChanges();

    const chip = page.querySelector<HTMLElement>('sbb-chip-label');
    expect(chip?.textContent).toContain('OTN 1085');
    expect(chip?.tabIndex).toBe(-1);
    expect(page.querySelector('sbb-tag')).toBeNull();
  });

  it('renders Guided and Full SFERA as the view labels', async () => {
    const { page } = await render();
    expect(page.textContent).toContain('Guided');
    expect(page.textContent).toContain('Full SFERA');
  });

  it('emits switchMode when a different toggle option is picked', async () => {
    const { fixture } = await render();
    const emitted: EditorMode[] = [];
    fixture.componentInstance.switchMode.subscribe((value) => emitted.push(value));

    const toggle = fixture.nativeElement.querySelector('sbb-toggle')!;
    // Lyne's toggle uses ngModelChange with the new value. Simulate the two paths
    // Angular's ControlValueAccessor would exercise: writeValue via DOM + change.
    (toggle as unknown as { value: string }).value = 'advanced';
    toggle.dispatchEvent(new Event('change', { bubbles: true }));

    expect(emitted).toContain('advanced');
  });

  it('reports fixture validator diagnostics in the summary', async () => {
    const { fixture, page, store, validator } = await render();
    store.addTimelinePoint({ kind: 'servicePoint', abbreviation: '', kilometre: [] });
    await validator.runNow();
    fixture.detectChanges();

    expect(page.textContent).toContain('1 error');
  });
});
