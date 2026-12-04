import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Panel } from './panel';

@Component({
  imports: [Panel],
  template: `
    <app-panel [label]="label" [count]="count" [level]="3">
      <button slot="actions" type="button">Act</button>
      <p>Body</p>
    </app-panel>
  `,
})
class Host {
  label = 'Timeline';
  count: number | undefined = 12;
}

describe('Panel', () => {
  async function render(): Promise<HTMLElement> {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('renders the label and count, and exposes the host as a labelled landmark', async () => {
    const page = await render();
    const panel = page.querySelector<HTMLElement>('app-panel')!;
    const heading = panel.querySelector('h3')!;
    expect(heading.textContent).toBe('Timeline');
    expect(panel.getAttribute('role')).toBe('region');
    expect(panel.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(panel.textContent).toContain('12');
    expect(panel.textContent).toContain('Act');
    expect(panel.textContent).toContain('Body');
  });
});
