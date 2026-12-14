import { Component, computed, output, signal } from '@angular/core';
import { SbbCard, SbbCardButton } from '@sbb-esta/lyne-angular/card';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbIcon } from '@sbb-esta/lyne-angular/icon';
import { SbbTitle } from '@sbb-esta/lyne-angular/title';
import type { JourneyPointKind } from '../../../../domain';
import { injectMessages } from '../../../../util';

const JOURNEY_POINT_KINDS: readonly JourneyPointKind[] = ['servicePoint', 'signal'];

/** The searchable list of JourneyPoint types the user can add. */
@Component({
  imports: [SbbCard, SbbCardButton, SbbFormField, SbbIcon, SbbTitle],
  selector: 'app-journey-point-type-picker',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    sbb-form-field {
      width: 100%;
    }
    ul {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    sbb-title {
      margin: 0;
    }
    p {
      margin: 0.25rem 0 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    <sbb-form-field size="s">
      <sbb-icon slot="prefix" name="magnifying-glass-small" />
      <label for="journey-point-type-search">{{ m().journeyView.searchTypes }}</label>
      <input
        #search
        id="journey-point-type-search"
        autocomplete="off"
        (input)="query.set(search.value)"
      />
    </sbb-form-field>
    <ul>
      @for (type of matches(); track type.kind) {
        <li>
          <sbb-card color="white">
            <sbb-card-button (click)="pick.emit(type.kind)">{{
              m().journeyView.addKind(type.kind)
            }}</sbb-card-button>
            <sbb-title level="5" visualLevel="5">{{ type.label }}</sbb-title>
            <p>{{ type.description }}</p>
          </sbb-card>
        </li>
      } @empty {
        <li>
          <p>{{ m().journeyView.noTypeMatches(query()) }}</p>
        </li>
      }
    </ul>
  `,
})
export class JourneyPointTypePicker {
  readonly pick = output<JourneyPointKind>();

  protected readonly m = injectMessages();
  protected readonly query = signal('');
  protected readonly matches = computed(() => {
    const query = this.query().trim().toLowerCase();
    const { terms, journeyView } = this.m();
    return JOURNEY_POINT_KINDS.map((kind) => ({
      kind,
      label: terms.journeyPointKinds[kind],
      description: journeyView.kindDescriptions[kind],
    })).filter((type) => type.label.toLowerCase().includes(query));
  });
}
