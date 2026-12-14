import { Component, input, output } from '@angular/core';
import { SbbTransparentButton } from '@sbb-esta/lyne-angular/button';
import type { JourneyFileRow, ReviewProblem } from '../../../../domain';
import { injectMessages } from '../../../../util';

/**
 * The details of one Journey file: its name, its type, its Source file, the Journey file it
 * replaced, what lint reports on it, and its XML as exported now. The XML is read only.
 */
@Component({
  imports: [SbbTransparentButton],
  selector: 'app-journey-file-details',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sbb-spacing-fixed-4x);
      min-width: 0;
      padding: 1.5rem;
      border: 1px solid var(--sbb-color-4);
      border-radius: var(--sbb-border-radius-4x);
      background: var(--sbb-background-color-1);
    }
    header {
      display: flex;
      align-items: flex-start;
      gap: var(--sbb-spacing-fixed-4x);
    }
    h2 {
      flex: 1;
      margin: 0;
      font-size: 1.25rem;
      word-break: break-all;
    }
    dl {
      display: grid;
      grid-template-columns: 8rem 1fr;
      gap: 0.25rem 1rem;
      margin: 0;
      font-size: 0.875rem;
    }
    dt {
      color: var(--sbb-color-4);
    }
    dd {
      margin: 0;
      word-break: break-all;
    }
    ul {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 0.875rem;
    }
    li {
      padding: 0.375rem 0.75rem;
      border-left: 4px solid var(--sbb-color-error);
    }
    li.warning {
      border-color: var(--sbb-color-peach);
    }
    .hint {
      display: block;
      color: var(--sbb-color-4);
    }
    pre {
      margin: 0;
      padding: 1rem;
      overflow: auto;
      flex: 1 1 auto;
      min-height: 0;
      border-radius: var(--sbb-border-radius-2x);
      background: var(--sbb-background-color-3);
      font-size: 0.75rem;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    <header>
      <h2>{{ file().fileName }}</h2>
      <sbb-transparent-button
        size="s"
        icon-name="cross-small"
        [attr.aria-label]="m().fileExplorer.closeDetails"
        [attr.title]="m().fileExplorer.closeDetails"
        (click)="closed.emit()"
      />
    </header>
    <dl>
      <dt>{{ m().fileExplorer.type }}</dt>
      <dd>{{ file().root }}</dd>
      <dt>{{ m().fileExplorer.sourceFile }}</dt>
      <dd>{{ file().sourceFile ?? m().fileExplorer.noSourceFile }}</dd>
      @if (file().replaced; as replaced) {
        <dt>{{ m().fileExplorer.replaced }}</dt>
        <dd>{{ m().fileExplorer.replacedFile(replaced.fileName, replaced.edited) }}</dd>
      }
    </dl>
    @if (problems(); as found) {
      @if (found.length > 0) {
        <ul [attr.aria-label]="m().fileExplorer.problems">
          @for (problem of found; track $index) {
            <li [class.warning]="problem.severity === 'warning'">
              {{ m().fileExplorer.problemOnLine(problem.line, problem.message) }}
              @if (problem.hint) {
                <span class="hint">{{ problem.hint }}</span>
              }
            </li>
          }
        </ul>
      } @else {
        <p class="note">{{ m().fileExplorer.noProblems }}</p>
      }
    } @else {
      <p class="note">{{ m().fileExplorer.notChecked }}</p>
    }
    <pre [attr.aria-label]="m().fileExplorer.xml">{{ text() }}</pre>
  `,
})
export class JourneyFileDetails {
  protected readonly m = injectMessages();

  readonly file = input.required<JourneyFileRow>();
  /** What lint reports on the file, in line order. Undefined after a failed lint run. */
  readonly problems = input.required<readonly ReviewProblem[] | undefined>();
  /** The text of the file as exported now. */
  readonly text = input.required<string>();

  readonly closed = output<void>();
}
