import { Component, input } from '@angular/core';
import type { JourneyFileRow, ReviewProblem } from '../../../../domain';

/**
 * The details of one Journey file: its name, its type, its Source file, the Journey file it
 * replaced, what lint reports on it, and its XML as exported now. The XML is read only.
 */
@Component({
  selector: 'app-journey-file-details',
  styles: `
    :host {
      position: sticky;
      top: var(--sbb-spacing-fixed-4x);
      display: flex;
      flex-direction: column;
      gap: var(--sbb-spacing-fixed-4x);
      min-width: 0;
      padding: 1.5rem;
      border: 1px solid var(--sbb-color-cloud);
      border-radius: var(--sbb-border-radius-4x);
      background: var(--sbb-color-white);
    }
    h2 {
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
      max-height: 28rem;
      border-radius: var(--sbb-border-radius-2x);
      background: var(--sbb-color-milk);
      font-size: 0.75rem;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    <h2>{{ file().fileName }}</h2>
    <dl>
      <dt>Type</dt>
      <dd>{{ file().root }}</dd>
      <dt>Source file</dt>
      <dd>{{ file().sourceFile ?? 'None. You created this file.' }}</dd>
      @if (file().replaced; as replaced) {
        <dt>Replaced</dt>
        <dd>{{ replaced.fileName }}{{ replaced.edited ? ', which had edits' : '' }}</dd>
      }
    </dl>
    @if (problems(); as found) {
      @if (found.length > 0) {
        <ul aria-label="Problems that lint reports on this file">
          @for (problem of found; track $index) {
            <li [class.warning]="problem.severity === 'warning'">
              Line {{ problem.line }}: {{ problem.message }}
              @if (problem.hint) {
                <span class="hint">{{ problem.hint }}</span>
              }
            </li>
          }
        </ul>
      } @else {
        <p class="note">Lint reports nothing on this file.</p>
      }
    } @else {
      <p class="note">Lint could not check this file.</p>
    }
    <pre aria-label="XML of this file as exported now">{{ text() }}</pre>
  `,
})
export class JourneyFileDetails {
  readonly file = input.required<JourneyFileRow>();
  /** What lint reports on the file, in line order. Undefined after a failed lint run. */
  readonly problems = input.required<readonly ReviewProblem[] | undefined>();
  /** The text of the file as exported now. */
  readonly text = input.required<string>();
}
