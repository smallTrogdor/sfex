import { Component, input, output } from '@angular/core';
import { SbbTransparentButton, SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { injectMessages } from '../../../../util';

/** The search and the three actions above the list of JourneyFiles. */
@Component({
  imports: [SbbTransparentButton, SbbButton, SbbFormField, SbbIcon, SbbSecondaryButton],
  selector: 'app-explorer-toolbar',
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--sbb-spacing-fixed-3x);
    }
    .search {
      flex: 1;
    }
  `,
  template: `
    <sbb-form-field class="search" size="s">
      <sbb-icon slot="prefix" name="magnifying-glass-small" />
      <label for="file-search">{{ m().fileExplorer.search }}</label>
      <input
        #search
        id="file-search"
        type="search"
        [placeholder]="m().fileExplorer.searchPlaceholder"
        [value]="query()"
        (input)="queryChange.emit(search.value)"
      />
    </sbb-form-field>
    <sbb-button size="s" icon-name="upload-small" (click)="upload.emit()">
      {{ m().fileExplorer.uploadMore }}
    </sbb-button>
    <sbb-secondary-button size="s" icon-name="plus-small" (click)="create.emit()">
      {{ m().fileExplorer.createMore }}
    </sbb-secondary-button>
    <sbb-transparent-button size="s" icon-name="trash-small" (click)="clear.emit()">
      {{ m().fileExplorer.clearJourneyFileSet }}
    </sbb-transparent-button>
  `,
})
export class ExplorerToolbar {
  protected readonly m = injectMessages();

  readonly query = input.required<string>();

  readonly queryChange = output<string>();
  readonly upload = output<void>();
  readonly create = output<void>();
  readonly clear = output<void>();
}
