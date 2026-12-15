import { Component, input, output } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbMenu, SbbMenuTrigger } from '@sbb-esta/lyne-angular/menu';
import { SbbToggleCheck } from '@sbb-esta/lyne-angular/toggle-check';
import { injectMessages } from '../../../../util';

/** The settings of the Journey view: a button that opens a menu of toggle checks. */
@Component({
  imports: [SbbMenu, SbbMenuTrigger, SbbSecondaryButton, SbbToggleCheck],
  selector: 'app-view-settings',
  styles: `
    :host {
      display: contents;
    }
    // Wider than a Lyne menu by default, so that the label fits in every language. French is the
    // longest.
    sbb-menu {
      --sbb-menu-max-width: 26rem;
    }
    // The menu is dark, so its toggle check takes light text and the padding of a menu entry.
    // Its label is a step smaller than that of a small toggle check.
    sbb-toggle-check {
      --sbb-toggle-check-color: var(--sbb-menu-color, var(--sbb-color-white));
      --sbb-toggle-check-font-size: var(--sbb-text-font-size-xs);
      display: block;
      padding: 0.75rem 1rem;
      white-space: nowrap;
    }
  `,
  template: `
    <sbb-secondary-button
      size="s"
      icon-name="controls-small"
      [attr.aria-label]="m().journeyView.settings"
      [attr.title]="m().journeyView.settings"
      [sbbMenu]="menu"
    />
    <sbb-menu #menu="sbbMenu">
      <sbb-toggle-check
        #deviations
        size="s"
        labelPosition="before"
        [checked]="showTimeDifferences()"
        (change)="showTimeDifferencesChange.emit(deviations.checked)"
      >
        {{ m().journeyView.plannedTimeDeviations }}
      </sbb-toggle-check>
    </sbb-menu>
  `,
})
export class ViewSettings {
  /** Whether the Rows show the differences from planned times. */
  readonly showTimeDifferences = input.required<boolean>();
  readonly showTimeDifferencesChange = output<boolean>();

  protected readonly m = injectMessages();
}
