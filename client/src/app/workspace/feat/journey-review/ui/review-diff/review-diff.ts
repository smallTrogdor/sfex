import { Component, input, output } from '@angular/core';
import { SbbBlockLinkButton } from '@sbb-esta/lyne-angular/link';
import { SbbStatus } from '@sbb-esta/lyne-angular/status';
import type { DiffLine, ReviewProblem } from '../../../../domain';
import { injectMessages } from '../../../../util';

/** A line of the diff, or a run of unchanged lines that is folded away. */
export type DiffItem =
  | { readonly kind: 'line'; readonly index: number; readonly line: DiffLine }
  | { readonly kind: 'gap'; readonly key: number; readonly count: number };

const SIGNS = { same: ' ', removed: '-', added: '+' } as const;

/**
 * The lines of one file's diff, with line numbers. What lint reported on a line is shown right
 * below it, with the hint on how to fix it.
 */
@Component({
  imports: [SbbBlockLinkButton, SbbStatus],
  selector: 'app-review-diff',
  styles: `
    :host {
      display: block;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.8125rem;
      line-height: 1.5;
    }
    .row {
      display: grid;
      grid-template-columns: 1.5rem 3.5rem 3.5rem 1.5rem 1fr;
      min-width: max-content;
    }
    .mark {
      color: var(--sbb-color-error);
      font-weight: 700;
      text-align: center;
      user-select: none;
    }
    .no {
      padding-inline: var(--sbb-spacing-fixed-2x);
      color: var(--sbb-color-4);
      text-align: end;
      user-select: none;
    }
    .sign {
      text-align: center;
      user-select: none;
    }
    .text {
      padding-inline-end: var(--sbb-spacing-fixed-4x);
      white-space: pre;
    }
    .removed {
      background: color-mix(in srgb, var(--sbb-color-red) 14%, transparent);
    }
    .added {
      background: color-mix(in srgb, var(--sbb-color-green) 16%, transparent);
    }
    .problem {
      background: color-mix(in srgb, var(--sbb-color-error) 10%, transparent);
    }
    .problem.only-warnings {
      background: color-mix(in srgb, var(--sbb-color-warning) 18%, transparent);
    }
    .only-warnings .mark {
      color: var(--sbb-color-1);
    }
    .annotation {
      // Stays in view while a long line scrolls sideways.
      position: sticky;
      inset-inline-start: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sbb-spacing-fixed-2x);
      padding: var(--sbb-spacing-fixed-3x) var(--sbb-spacing-fixed-4x);
      border-inline-start: var(--sbb-spacing-fixed-1x) solid var(--sbb-color-error);
      background: color-mix(in srgb, var(--sbb-color-error) 6%, var(--sbb-background-color-1));
      font-family: var(--sbb-typo-font-family, sans-serif);
      font-size: 1rem;
      line-height: 1.4;
      white-space: normal;
    }
    .annotation.warning {
      border-inline-start-color: var(--sbb-color-warning);
      background: color-mix(in srgb, var(--sbb-color-warning) 12%, var(--sbb-background-color-1));
    }
    .message {
      color: var(--sbb-color-1);
      font-weight: 700;
      overflow-wrap: anywhere;
    }
    .path {
      color: var(--sbb-color-4);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.8125rem;
      overflow-wrap: anywhere;
    }
    .hint {
      --sbb-status-text-color: var(--sbb-color-1);
      padding: var(--sbb-spacing-fixed-2x) var(--sbb-spacing-fixed-3x);
      border-radius: var(--sbb-border-radius-4x);
      background: var(--sbb-background-color-1);
      overflow-wrap: anywhere;
    }
    .hint strong {
      margin-inline-end: var(--sbb-spacing-fixed-1x);
    }
    .gap {
      font-family: var(--sbb-typo-font-family, sans-serif);
      padding: var(--sbb-spacing-fixed-1x) var(--sbb-spacing-fixed-4x);
      background: var(--sbb-background-color-3);
    }
  `,
  template: `
    @for (item of items(); track item.kind === 'gap' ? 'gap' + item.key : item.index) {
      @if (item.kind === 'gap') {
        <div class="gap">
          <sbb-block-link-button size="xs" (click)="expand.emit(item.key)">
            {{ m().review.showUnchanged(item.count) }}
          </sbb-block-link-button>
        </div>
      } @else {
        @let found = problemsOf(item.line);
        <div
          class="row"
          [class]="item.line.kind"
          [class.problem]="found.length > 0"
          [class.only-warnings]="found.length > 0 && !hasError(found)"
          [id]="'diff-row-' + item.index"
        >
          <span class="mark" aria-hidden="true">{{ found.length > 0 ? '!' : '' }}</span>
          <span class="no">{{ item.line.beforeLine }}</span>
          <span class="no">{{ item.line.afterLine }}</span>
          <span class="sign">{{ sign(item.line) }}</span>
          <span class="text">{{ item.line.text }}</span>
        </div>
        @for (problem of found; track $index) {
          <div
            class="annotation"
            role="group"
            [class.warning]="problem.severity === 'warning'"
            [attr.aria-label]="
              problem.severity === 'error'
                ? m().review.errorOnLine(problem.line)
                : m().review.warningOnLine(problem.line)
            "
          >
            <sbb-status [type]="problem.severity">
              <span class="message">{{ problem.message }}</span>
            </sbb-status>
            @if (problem.path) {
              <code class="path">{{ problem.path }}</code>
            }
            @if (problem.hint) {
              <sbb-status class="hint" type="info">
                <strong>{{ m().review.hint }}</strong> {{ problem.hint }}
              </sbb-status>
            }
          </div>
        }
      }
    }
  `,
})
export class ReviewDiff {
  protected readonly m = injectMessages();

  readonly items = input.required<readonly DiffItem[]>();
  /** What lint reported, by line number after the edits. */
  readonly problems = input<ReadonlyMap<number, readonly ReviewProblem[]>>(new Map());
  /** The key of the gap the user opens. */
  readonly expand = output<number>();

  protected problemsOf(line: DiffLine): readonly ReviewProblem[] {
    return line.afterLine === undefined ? [] : (this.problems().get(line.afterLine) ?? []);
  }

  protected hasError(problems: readonly ReviewProblem[]): boolean {
    return problems.some((problem) => problem.severity === 'error');
  }

  protected sign(line: DiffLine): string {
    return SIGNS[line.kind];
  }
}
