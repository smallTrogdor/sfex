import { Component, computed, output, signal } from '@angular/core';
import { SbbCard, SbbCardButton } from '@sbb-esta/lyne-angular/card';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbTitle } from '@sbb-esta/lyne-angular/title';
import { JOURNEY_POINT_KIND_LABELS, type JourneyPointKind } from '../../../../domain';

const DESCRIPTIONS: Readonly<Record<JourneyPointKind, string>> = {
  servicePoint: 'A TimingPoint and TAF_TAP_Location in a SegmentProfile, with stop, skip or pass',
  signal: 'A Signal in a SegmentProfile',
};

const JOURNEY_POINT_TYPES = (['servicePoint', 'signal'] as const).map((kind) => ({
  kind,
  label: JOURNEY_POINT_KIND_LABELS[kind],
  description: DESCRIPTIONS[kind],
}));

/** The searchable list of JourneyPoint types the user can add. */
@Component({
  imports: [SbbCard, SbbCardButton, SbbFormField, SbbTitle],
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
      <label for="journey-point-type-search">Search JourneyPoint types</label>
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
            <sbb-card-button (click)="pick.emit(type.kind)">Add a {{ type.label }}</sbb-card-button>
            <sbb-title level="5" visualLevel="5">{{ type.label }}</sbb-title>
            <p>{{ type.description }}</p>
          </sbb-card>
        </li>
      } @empty {
        <li>
          <p>No JourneyPoint type matches "{{ query() }}".</p>
        </li>
      }
    </ul>
  `,
})
export class JourneyPointTypePicker {
  readonly pick = output<JourneyPointKind>();

  protected readonly query = signal('');
  protected readonly matches = computed(() => {
    const query = this.query().trim().toLowerCase();
    return JOURNEY_POINT_TYPES.filter((type) => type.label.toLowerCase().includes(query));
  });
}
