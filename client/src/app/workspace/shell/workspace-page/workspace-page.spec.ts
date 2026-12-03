import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { SbbSecondaryButtonElement } from '@sbb-esta/lyne-elements/button.pure.js';
import type { SbbCheckboxElement } from '@sbb-esta/lyne-elements/checkbox.pure.js';
import { WorkspacePage } from './workspace-page';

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

  it('renders the Lyne demo with registered web components', () => {
    expect(page.querySelector('h1')?.textContent).toContain('A little Lyne, live.');
    for (const tag of ['sbb-card', 'sbb-form-field', 'sbb-checkbox', 'sbb-button']) {
      expect(page.querySelector(tag)).toBeInstanceOf(customElements.get(tag));
    }
  });

  it('updates the live greeting from the name input, with a fallback for blank names', async () => {
    const input = page.querySelector('input');
    if (!input) throw new Error('Expected the name input');

    expect(page.querySelector('.greeting')?.textContent).toBe('Hello, Lyne.');

    input.value = '  Ada  ';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(page.querySelector('.greeting')?.textContent).toBe('Hello, Ada.');

    input.value = '   ';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(page.querySelector('.greeting')?.textContent).toBe('Hello, Lyne.');
  });

  it('connects the Lyne checkbox to Angular forms', async () => {
    const checkbox = page.querySelector<SbbCheckboxElement>('sbb-checkbox');
    if (!checkbox) throw new Error('Expected the enthusiasm checkbox');

    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(page.querySelector('.greeting')?.textContent).toBe('Hello, Lyne!');

    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(page.querySelector('.greeting')?.textContent).toBe('Hello, Lyne.');
  });

  it('counts button clicks and enables reset only when there is something to reset', async () => {
    const button = page.querySelector<HTMLElement>('sbb-button');
    const reset = page.querySelector<SbbSecondaryButtonElement>('sbb-secondary-button');
    if (!button || !reset) throw new Error('Expected the demo buttons');

    expect(reset.disabled).toBe(true);
    expect(page.querySelector('.counter')?.textContent).toContain('clicks counted');

    button.click();
    await fixture.whenStable();
    expect(page.querySelector('.count')?.textContent).toBe('1');
    expect(page.querySelector('.counter')?.textContent).toContain('click counted');
    expect(reset.disabled).toBe(false);

    button.click();
    await fixture.whenStable();
    expect(page.querySelector('.count')?.textContent).toBe('2');

    reset.click();
    await fixture.whenStable();
    expect(page.querySelector('.count')?.textContent).toBe('0');
    expect(reset.disabled).toBe(true);
  });
});
