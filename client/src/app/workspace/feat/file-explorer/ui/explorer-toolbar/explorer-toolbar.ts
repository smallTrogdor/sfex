import { Component, input, output } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';

/** The search and the three actions above the list of Journey files. */
@Component({
  imports: [SbbButton, SbbFormField, SbbSecondaryButton],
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
    .clear {
      --sbb-button-color-default-text: var(--sbb-color-error);
      --sbb-button-color-default-border: var(--sbb-color-error);
      --sbb-button-color-hover-text: var(--sbb-color-white);
      --sbb-button-color-hover-background: var(--sbb-color-error);
      --sbb-button-color-hover-border: var(--sbb-color-error);
      --sbb-button-color-active-text: var(--sbb-color-white);
      --sbb-button-color-active-background: var(--sbb-color-error);
      --sbb-button-color-active-border: var(--sbb-color-error);
    }
  `,
  template: `
    <sbb-form-field class="search" size="s">
      <label for="file-search">Search the Journey files</label>
      <input
        #search
        id="file-search"
        type="search"
        placeholder="Name of a Journey file or of its Source file"
        [value]="query()"
        (input)="queryChange.emit(search.value)"
      />
    </sbb-form-field>
    <sbb-button size="s" icon-name="upload-small" (click)="upload.emit()">
      Upload more files
    </sbb-button>
    <sbb-secondary-button size="s" icon-name="plus-small" (click)="create.emit()">
      Create more files
    </sbb-secondary-button>
    <sbb-secondary-button class="clear" size="s" icon-name="trash-small" (click)="clear.emit()">
      Clear Journey
    </sbb-secondary-button>
  `,
})
export class ExplorerToolbar {
  readonly query = input.required<string>();

  readonly queryChange = output<string>();
  readonly upload = output<void>();
  readonly create = output<void>();
  readonly clear = output<void>();
}
