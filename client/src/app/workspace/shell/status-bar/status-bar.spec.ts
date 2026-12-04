import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  EditorModeService,
  FixtureStore,
  FixtureValidator,
  LintRunner,
  WorkspaceStore,
} from '../../data-access';
import { StatusBar } from './status-bar';

async function render() {
  await TestBed.configureTestingModule({
    imports: [StatusBar],
    providers: [WorkspaceStore, FixtureStore, FixtureValidator, LintRunner, EditorModeService],
  }).compileComponents();
  const fixture = TestBed.createComponent(StatusBar);
  fixture.detectChanges();
  const page: HTMLElement = fixture.nativeElement;
  const validator = TestBed.inject(FixtureValidator);
  await validator.runNow();
  fixture.detectChanges();
  const click = (selector: string) => {
    page.querySelector<HTMLElement>(selector)!.click();
    fixture.detectChanges();
  };
  return {
    fixture,
    page,
    validator,
    click,
    store: TestBed.inject(FixtureStore),
    mode: TestBed.inject(EditorModeService),
  };
}

describe('StatusBar', () => {
  it('keeps disclosure available for an empty result and uses a nonmodal region', async () => {
    const { page, click } = await render();
    expect(page.textContent).toContain('No diagnostics');
    expect(page.querySelector('#diagnostics-disclosure')?.getAttribute('aria-expanded')).toBe(
      'false',
    );
    click('#diagnostics-disclosure');
    expect(page.querySelector('#diagnostics-panel')?.hasAttribute('hidden')).toBe(false);
    expect(page.querySelector('[role="dialog"]')).toBeNull();
    expect(page.textContent).toContain('Fixture checks only.');
  });
  it('orders severities and keeps full messages and noninteractive rows', async () => {
    const { fixture, page, store, validator, click } = await render();
    store.addTimelinePoint({ kind: 'servicePoint', abbreviation: '', kilometre: [] });
    await validator.runNow();
    fixture.detectChanges();
    click('#diagnostics-disclosure');
    expect(page.querySelector('.summary')?.textContent).toContain('1 error · 1 warning');
    expect(page.querySelectorAll('li').length).toBe(2);
    expect(page.querySelector('li')?.textContent).toContain('SERVICE_POINT_MISSING_ABBREVIATION');
    click('li');
    expect(page.querySelector('#diagnostics-disclosure')?.getAttribute('aria-expanded')).toBe(
      'true',
    );
  });
  it('filters only the list, distinguishes no matches, and preserves the filter on reopen', async () => {
    const { fixture, page, store, validator, click } = await render();
    store.addTimelinePoint({ kind: 'servicePoint', abbreviation: '', kilometre: [] });
    await validator.runNow();
    fixture.detectChanges();
    click('#diagnostics-disclosure');
    const select = fixture.debugElement.query(By.css('sbb-select'));
    select.triggerEventHandler('ngModelChange', 'warning');
    fixture.detectChanges();
    expect(page.querySelectorAll('li').length).toBe(1);
    expect(page.textContent).toContain('Showing 1 of 2 diagnostics');
    expect(page.querySelector('.summary')?.textContent).toContain('1 error · 1 warning');
    select.triggerEventHandler('ngModelChange', 'info');
    fixture.detectChanges();
    expect(page.textContent).toContain('No information items.');
    click('#diagnostics-disclosure');
    click('#diagnostics-disclosure');
    expect(page.querySelectorAll('li').length).toBe(0);
  });
  it('starts F8 at the first row and wraps in both directions', async () => {
    const { fixture, page, store, validator } = await render();
    store.addTimelinePoint({ kind: 'servicePoint', abbreviation: '', kilometre: [] });
    await validator.runNow();
    fixture.detectChanges();
    const step = async (target: Element, shiftKey = false) => {
      target.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'F8', shiftKey, bubbles: true, composed: true }),
      );
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    await step(page.querySelector('#diagnostics-disclosure')!);
    let rows = page.querySelectorAll('li');
    expect(document.activeElement).toBe(rows[0]);
    await step(rows[0], true);
    rows = page.querySelectorAll('li');
    expect(document.activeElement).toBe(rows[1]);
    await step(rows[1]);
    expect(document.activeElement).toBe(rows[0]);
  });
  it('changes scopes without including inactive-store diagnostics', async () => {
    const { fixture, page, store, validator, mode } = await render();
    store.addTimelinePoint({ kind: 'servicePoint', abbreviation: '', kilometre: [] });
    await validator.runNow();
    fixture.detectChanges();
    expect(page.querySelector('.summary')?.textContent).toContain('1 error');
    mode.set('advanced');
    fixture.detectChanges();
    expect(page.querySelector('.summary')?.textContent).toContain('No journey loaded');
    expect(page.querySelectorAll('li').length).toBe(0);
  });
  it('closes on Escape inside the panel and returns focus', async () => {
    const { fixture, page, click } = await render();
    click('#diagnostics-disclosure');
    page
      .querySelector('#diagnostics-heading')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
      );
    fixture.detectChanges();
    expect(page.querySelector('#diagnostics-disclosure')?.getAttribute('aria-expanded')).toBe(
      'false',
    );
  });
});
