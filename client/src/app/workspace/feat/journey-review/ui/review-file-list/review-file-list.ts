import { Component, input, output } from '@angular/core';
import { SbbCard, SbbCardBadge, SbbCardButton } from '@sbb-esta/lyne-angular/card';
import { SbbStatus } from '@sbb-esta/lyne-angular/status';

/** One file of the list. */
export interface ReviewListFile {
  readonly key: string;
  readonly fileName: string;
  readonly rootName: string;
  /** Inserted in the editor. Such a file is always changed. */
  readonly inserted: boolean;
  readonly changed: boolean;
  /** Missing while lint is still checking. */
  readonly errors?: number;
}

/** The files of the Journey as cards, one of them selected. Errors come first on a card. */
@Component({
  imports: [SbbCard, SbbCardBadge, SbbCardButton, SbbStatus],
  selector: 'app-review-file-list',
  styles: `
    :host {
      // The scroll container and the paint containment of the items both clip at their box.
      // So the room for the card shadow has to sit inside them. The negative inline margin
      // gives that room back to the layout.
      display: block;
      overflow-y: auto;
      margin-inline: calc(-1 * var(--sbb-spacing-fixed-5x));
    }
    ul {
      display: flex;
      flex-direction: column;
      margin: 0;
      padding: var(--sbb-spacing-fixed-4x) 0;
      list-style: none;
    }
    li {
      // Cards outside the view skip layout and paint, so a long list stays cheap. The padding
      // keeps the focus ring and the shadow of a card inside the painted area. The negative
      // block margin keeps the gap between two cards at 0.5rem.
      padding: var(--sbb-spacing-fixed-5x);
      margin-block: calc(-1 * var(--sbb-spacing-fixed-4x));
      content-visibility: auto;
      contain-intrinsic-size: auto 5rem;
    }
    sbb-card {
      --sbb-card-hover-shift: 0;
    }
    // The default hover shadow (level 9, 8rem blur) is far larger than any room the list can
    // give it without clipping. Level 3 stays within about 1rem. Styles from outside beat the
    // card's own :host rule.
    sbb-card:hover {
      box-shadow: var(--sbb-box-shadow-level-3-hard);
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: var(--sbb-spacing-fixed-1x);
      min-width: 0;
    }
    .kind {
      font-weight: 700;
    }
    .name {
      overflow-wrap: anywhere;
      color: var(--sbb-color-4);
      font-size: 0.875rem;
    }
  `,
  template: `
    <ul aria-label="Files of the Journey">
      @for (file of files(); track file.key) {
        <li>
          <sbb-card color="white">
            <sbb-card-button
              [active]="file.key === selectedKey()"
              [attr.aria-current]="file.key === selectedKey() ? 'true' : null"
              (click)="choose.emit(file.key)"
            >
              Show {{ file.fileName }}
            </sbb-card-button>
            @if (file.inserted) {
              <sbb-card-badge>Inserted</sbb-card-badge>
            } @else if (file.changed) {
              <sbb-card-badge>Changed</sbb-card-badge>
            }
            <div class="content">
              @if (file.errors) {
                <sbb-status type="error">
                  {{ file.errors === 1 ? '1 error' : file.errors + ' errors' }}
                </sbb-status>
              }
              <span class="kind">{{ file.rootName }}</span>
              <span class="name">{{ file.fileName }}</span>
            </div>
          </sbb-card>
        </li>
      }
    </ul>
  `,
})
export class ReviewFileList {
  readonly files = input.required<readonly ReviewListFile[]>();
  readonly selectedKey = input<string>();
  readonly choose = output<string>();
}
