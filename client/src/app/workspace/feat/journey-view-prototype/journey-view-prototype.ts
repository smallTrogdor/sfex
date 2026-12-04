// PROTOTYPE, throw me away.
// Three variants of the Journey view with its edit sidebar, switchable via ?variant= on the
// existing workspace page. Question: what should step 2 of #41 look like? Each variant takes a
// different position on row layout, sidebar placement, when an edit commits, and how search works.
import { JsonPipe } from '@angular/common';
import { Component, computed, inject, isDevMode, OnInit } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { map } from 'rxjs';
import { PrototypeJourney } from './prototype-journey';
import { PrototypeSwitcher, type PrototypeVariant } from './prototype-switcher';
import { VariantATable } from './variant-a-table';
import { VariantBList } from './variant-b-list';
import { VariantCTimeline } from './variant-c-timeline';

const VARIANTS: readonly PrototypeVariant[] = [
  { key: 'A', name: 'Table, docked sidebar, Save' },
  { key: 'B', name: 'List, inspector, live edits' },
  { key: 'C', name: 'Timeline, overlay, review on save' },
];

@Component({
  imports: [JsonPipe, PrototypeSwitcher, SbbSecondaryButton, VariantATable, VariantBList, VariantCTimeline],
  providers: [PrototypeJourney],
  selector: 'app-journey-view-prototype',
  styles: `
    :host { display: block; padding-bottom: 5rem; }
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
      </span>
      <sbb-secondary-button size="s" (click)="journey.loadSample()">Reload sample journey</sbb-secondary-button>
    </div>

    @if (!journey.journeyLoaded()) {
      <p>Loading the sample journey…</p>
    } @else {
      @switch (variant()) {
        @case ('B') { <app-variant-b-list /> }
        @case ('C') { <app-variant-c-timeline /> }
        @default { <app-variant-a-table /> }
      }
    }

    <details open>
      <summary>Prototype state</summary>
      <pre>{{ state() | json }}</pre>
    </details>

    @if (showSwitcher) {
      <app-prototype-switcher [variants]="variants" [current]="variant()" (choose)="choose($event)" />
    }
  `,
})
export class JourneyViewPrototype implements OnInit {
  protected readonly journey = inject(PrototypeJourney);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly variants = VARIANTS;
  protected readonly showSwitcher = isDevMode();
  protected readonly variant = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('variant')?.toUpperCase() ?? 'A')),
    { initialValue: 'A' },
  );
  protected readonly state = computed(() => ({
    variant: this.variant(),
    selected: this.journey.selected() ?? null,
    edits: this.journey.editLog(),
  }));

  ngOnInit(): void {
    if (!this.journey.journeyLoaded()) {
      void this.journey.loadSample();
    }
  }

  protected choose(key: string): void {
    void this.router.navigate([], {
      queryParams: { variant: key },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
