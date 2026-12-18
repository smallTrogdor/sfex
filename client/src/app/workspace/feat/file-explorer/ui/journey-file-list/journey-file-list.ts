import { Component, computed, input, output } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import {
  hasProblems,
  JOURNEY_FILE_ROOTS,
  matchesFileSearch,
  type JourneyFileRoot,
  type JourneyFileRow,
  type SegmentProfileIdentification,
} from '../../../../domain';
import { injectMessages } from '../../../../util';

/** A group with more files than this starts collapsed. */
const OPEN_GROUP_LIMIT = 10;

const GROUP_LABELS: Readonly<Record<JourneyFileRoot, string>> = {
  JourneyProfile: 'JourneyProfile',
  SegmentProfile: 'SegmentProfiles',
  TrainCharacteristics: 'TrainCharacteristics',
  RelatedTrainInformation: 'RelatedTrainInformation',
  G2B_EventPayload: 'G2B_EventPayload',
};

/**
 * The JourneyFiles of the Journey file set, one group per type in the order of the JourneyFile
 * roots. The missing SegmentProfiles form their own group above the others. A group with more than
 * 10 files starts collapsed, and a search with text opens every group.
 */
@Component({
  imports: [SbbSecondaryButton],
  selector: 'app-journey-file-list',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sbb-spacing-fixed-4x);
      min-width: 0;
    }
    details {
      border: 1px solid var(--sbb-color-4);
      border-radius: var(--sbb-border-radius-4x);
      background: var(--sbb-background-color-1);
    }
    summary {
      display: flex;
      align-items: center;
      gap: var(--sbb-spacing-fixed-4x);
      padding: 0.75rem 1rem;
      cursor: pointer;
      font-weight: bold;
      white-space: nowrap;
    }
    .count {
      font-weight: normal;
      color: var(--sbb-color-4);
    }
    summary:hover {
      background: var(--sbb-background-color-3);
    }
    summary .problems {
      font-weight: normal;
    }
    .spacer {
      flex: 1;
    }
    /* Points down on a closed group and up on an open one. */
    .chevron {
      flex: none;
      width: 0.5rem;
      height: 0.5rem;
      margin: 0 0.25rem 0.25rem;
      border: solid currentcolor;
      border-width: 0 2px 2px 0;
      transform: rotate(45deg);
      transition: transform var(--sbb-animation-duration-2x, 0.2s);
    }
    details[open] > summary .chevron {
      margin-bottom: -0.25rem;
      transform: rotate(-135deg);
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      border-top: 1px solid var(--sbb-color-4);
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sbb-spacing-fixed-4x);
      width: 100%;
      min-height: 2.5rem;
      padding: 0.25rem 1rem;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 0.875rem;
      text-align: left;
    }
    button.row {
      cursor: pointer;
    }
    button.row:hover {
      background: var(--sbb-background-color-3);
    }
    button.row.selected {
      background: var(--sbb-background-color-4);
    }
    li:last-child .row {
      border-radius: 0 0 var(--sbb-border-radius-4x) var(--sbb-border-radius-4x);
    }
    /* A long name stays on one line and fades out before what follows it. */
    .name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      font-family: var(--sbb-typo-font-family-monospace, monospace);
      white-space: nowrap;
      mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent);
    }
    .problems,
    .missing .name {
      color: var(--sbb-color-error);
    }
    .problems,
    .version {
      white-space: nowrap;
    }
    .note {
      margin: 0;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    @if (shownMissing().length > 0) {
      <details open>
        <summary>
          {{ m().fileExplorer.missingSegmentProfiles }}&ngsp;
          <span class="count">{{ shownMissing().length }}</span>
          <span class="spacer"></span>
          <span class="chevron" aria-hidden="true"></span>
        </summary>
        <ul [attr.aria-label]="m().fileExplorer.missingSegmentProfiles">
          @for (reference of shownMissing(); track $index) {
            <li>
              <div class="row missing" [title]="reference.spId">
                <span class="name">{{ reference.spId }}</span>
                <span class="version">{{ m().common.version(version(reference)) }}</span>
                <sbb-secondary-button
                  size="s"
                  [attr.aria-label]="m().fileExplorer.createMissing(reference.spId)"
                  (click)="createMissing.emit(reference)"
                >
                  {{ m().common.createIt }}
                </sbb-secondary-button>
              </div>
            </li>
          }
        </ul>
      </details>
    }

    @for (group of groups(); track group.root) {
      <details [open]="group.files.length <= openGroupLimit || searching()">
        <summary>
          {{ group.label }}&ngsp;
          <span class="count">{{ group.files.length }}</span>
          @if (group.withProblems > 0) {
            &ngsp;
            <span class="spacer"></span>
            <span class="problems">{{ m().fileExplorer.withProblems(group.withProblems) }}</span>
          } @else {
            <span class="spacer"></span>
          }
          <span class="chevron" aria-hidden="true"></span>
        </summary>
        <ul [attr.aria-label]="group.label">
          @for (file of group.files; track file.fileName) {
            <li>
              <button
                type="button"
                class="row"
                [class.selected]="file.fileName === selected()"
                [attr.aria-pressed]="file.fileName === selected()"
                [title]="file.fileName"
                (click)="fileToggle.emit(file.fileName)"
              >
                <span class="name">{{ file.fileName }}</span>
                <span class="problems">{{ describeDiagnostics(file) }}</span>
              </button>
            </li>
          }
        </ul>
      </details>
    }

    @if (groups().length === 0 && shownMissing().length === 0) {
      <p class="note">{{ m().fileExplorer.noFileMatches }}</p>
    }
  `,
})
export class JourneyFileList {
  /** Every JourneyFile of the Journey file set in its order. */
  readonly files = input.required<readonly JourneyFileRow[]>();
  readonly missing = input.required<readonly SegmentProfileIdentification[]>();
  readonly query = input.required<string>();
  /** The file name of the selected JourneyFile. */
  readonly selected = input<string>();

  /** A click on a JourneyFile, also on the selected one. */
  readonly fileToggle = output<string>();
  readonly createMissing = output<SegmentProfileIdentification>();

  protected readonly m = injectMessages();
  protected readonly openGroupLimit = OPEN_GROUP_LIMIT;

  /** What lint reports on the file, such as "2 errors, 1 warning". Empty when it reports nothing. */
  protected describeDiagnostics({ diagnostics }: JourneyFileRow): string {
    if (!diagnostics) {
      return '';
    }
    const { errors, warnings } = this.m().common;
    return [
      ...(diagnostics.errors > 0 ? [errors(diagnostics.errors)] : []),
      ...(diagnostics.warnings > 0 ? [warnings(diagnostics.warnings)] : []),
    ].join(', ');
  }

  protected version({ versionMajor, versionMinor }: SegmentProfileIdentification): string {
    return versionMinor === undefined ? versionMajor : `${versionMajor}.${versionMinor}`;
  }

  protected readonly searching = computed(() => this.query().trim() !== '');

  protected readonly shownMissing = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.missing().filter(({ spId }) => spId.toLowerCase().includes(query));
  });

  protected readonly groups = computed(() => {
    const matching = this.files().filter((file) => matchesFileSearch(file, this.query()));
    return JOURNEY_FILE_ROOTS.map((root) => {
      const files = matching.filter((file) => file.root === root);
      return {
        root,
        label: GROUP_LABELS[root],
        files,
        withProblems: files.filter(hasProblems).length,
      };
    }).filter((group) => group.files.length > 0);
  });
}
