// PROTOTYPE, throw me away.
// The final candidate for step 2 of #41 on the existing workspace page. The three variants it
// was distilled from are in commit a37f647 on this branch.
import { JsonPipe } from '@angular/common';
import { Component, computed, inject, OnInit } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { JourneyViewFinal } from './journey-view-final';
import { PrototypeJourney } from './prototype-journey';

@Component({
  imports: [JourneyViewFinal, JsonPipe, SbbSecondaryButton],
  providers: [PrototypeJourney],
  selector: 'app-journey-view-prototype',
  styles: `
    :host { display: block; }
    .banner {
      display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; align-items: center; justify-content: space-between;
      margin-bottom: 1rem; padding: 0.5rem 0.75rem;
      border: 1px dashed var(--sbb-color-4); font-size: 0.875rem;
    }
    details { margin-top: 1.5rem; font-size: 0.8125rem; }
    pre { overflow: auto; max-height: 20rem; background: var(--sbb-background-color-1); padding: 0.75rem; }
  `,
  template: `
    <div class="banner">
      <span>
        <strong>Prototype for #41 step 2.</strong> Edits change rows in memory only, not the XML.
        Drag handles are only marked.
      </span>
      <sbb-secondary-button size="s" (click)="journey.loadSample()">Reload sample journey</sbb-secondary-button>
    </div>

    @if (!journey.journeyLoaded()) {
      <p>Loading the sample journey…</p>
    } @else {
      <app-journey-view-final />
    }

    <details>
      <summary>Prototype state</summary>
      <pre>{{ state() | json }}</pre>
    </details>
  `,
})
export class JourneyViewPrototype implements OnInit {
  protected readonly journey = inject(PrototypeJourney);

  protected readonly state = computed(() => ({
    selected: this.journey.selected() ?? null,
    edits: this.journey.editLog(),
  }));

  ngOnInit(): void {
    if (!this.journey.journeyLoaded()) {
      void this.journey.loadSample();
    }
  }
}
