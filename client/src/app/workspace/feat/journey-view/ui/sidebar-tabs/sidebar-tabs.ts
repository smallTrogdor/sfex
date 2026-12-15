import { Component, ElementRef, inject, input, output } from '@angular/core';

/** One tab: its key and its label. */
export interface SidebarTab<K extends string = string> {
  readonly key: K;
  readonly label: string;
}

/**
 * A row of tabs that controls one tab panel. The arrow keys move between the tabs, Home and End go
 * to the first and the last. Tab `key` has the id `sidebar-tab-key`, for the panel to refer to.
 */
@Component({
  selector: 'app-sidebar-tabs',
  styles: `
    :host {
      display: flex;
      gap: 1.5rem;
      margin-bottom: 1rem;
      border-bottom: 1px solid var(--sbb-background-color-4);
    }
    button {
      margin-bottom: -1px;
      padding: 0.5rem 0;
      border: 0;
      border-bottom: 2px solid transparent;
      background: none;
      color: var(--sbb-color-4);
      font: inherit;
      cursor: pointer;
    }
    button:focus-visible {
      outline: var(--sbb-focus-outline-color) solid var(--sbb-focus-outline-width);
      outline-offset: 2px;
    }
    button[aria-selected='true'] {
      border-bottom-color: currentcolor;
      color: inherit;
      font-weight: bold;
    }
  `,
  host: { role: 'tablist', '[attr.aria-label]': 'label()' },
  template: `
    @for (tab of tabs(); track tab.key) {
      <button
        type="button"
        role="tab"
        [id]="'sidebar-tab-' + tab.key"
        [attr.aria-controls]="panelId()"
        [attr.aria-selected]="selected() === tab.key"
        [tabindex]="selected() === tab.key ? 0 : -1"
        (click)="selectedChange.emit(tab.key)"
        (keydown)="keydown($event)"
      >
        {{ tab.label }}
      </button>
    }
  `,
})
export class SidebarTabs {
  readonly tabs = input.required<readonly SidebarTab[]>();
  readonly selected = input.required<string>();
  /** The accessible name of the tab list. */
  readonly label = input.required<string>();
  /** The id of the tab panel that the tabs control. */
  readonly panelId = input.required<string>();
  readonly selectedChange = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected keydown(event: KeyboardEvent): void {
    const tabs = this.tabs();
    const index = tabs.findIndex(({ key }) => key === this.selected());
    const last = tabs.length - 1;
    const next: Partial<Record<string, number>> = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    };
    const target = next[event.key];
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    const key = tabs[target].key;
    this.selectedChange.emit(key);
    this.host.nativeElement.querySelector<HTMLElement>(`[id="sidebar-tab-${key}"]`)?.focus();
  }
}
