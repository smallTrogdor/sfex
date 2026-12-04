import { CdkDrag, CdkDragPlaceholder, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { SbbAutocomplete } from '@sbb-esta/lyne-angular/autocomplete';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption, SbbOptionHint } from '@sbb-esta/lyne-angular/option';
import {
  SbbSidebar,
  SbbSidebarCloseButton,
  SbbSidebarContainer,
  SbbSidebarContent,
  SbbSidebarTitle,
} from '@sbb-esta/lyne-angular/sidebar';
import { WorkspaceStore } from '../../data-access';
import {
  matchesSearch,
  sharingLocationCode,
  type JourneyPoint,
  type LocationCode,
  type LocationCodeRefusal,
} from '../../domain';
import { JourneyCard, journeyPointLabel } from './ui/journey-card';
import { ServicePointForm } from './ui/service-point-form';
import { SignalForm } from './ui/signal-form';

const MAX_MATCHES = 12;
/** How long a card must be pressed before it drags, in milliseconds. A shorter press selects it. */
const LONG_PRESS = 400;

/**
 * The Journey view: a card per Service Point and Signal in journey order, a search that jumps to
 * a card, and a sidebar that edits the selected card. Every change applies to the XML at once.
 */
@Component({
  imports: [
    CdkDrag,
    CdkDragPlaceholder,
    CdkDropList,
    JourneyCard,
    SbbAutocomplete,
    SbbFormField,
    SbbOption,
    SbbOptionHint,
    SbbSidebar,
    SbbSidebarCloseButton,
    SbbSidebarContainer,
    SbbSidebarContent,
    SbbSidebarTitle,
    ServicePointForm,
    SignalForm,
  ],
  selector: 'app-journey-view',
  styleUrl: './journey-view.scss',
  templateUrl: './journey-view.html',
})
export class JourneyView {
  protected readonly store = inject(WorkspaceStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly journeyLoaded = this.store.journeyLoaded;
  protected readonly journeyPoints = this.store.journeyPoints;

  protected readonly query = signal('');
  protected readonly selectedKey = signal<string | undefined>(undefined);
  /** The card the last search jumped to. */
  protected readonly foundKey = signal<string | undefined>(undefined);
  protected readonly locationCodeError = signal<string | undefined>(undefined);

  protected readonly selected = computed(() =>
    this.journeyPoints().find((point) => point.key === this.selectedKey()),
  );
  protected readonly selectedServicePoint = computed(() => {
    const point = this.selected();
    return point?.kind === 'servicePoint' ? point : undefined;
  });
  protected readonly selectedSignal = computed(() => {
    const point = this.selected();
    return point?.kind === 'signal' ? point : undefined;
  });
  protected readonly title = computed(() => {
    const point = this.selected();
    return point
      ? `${point.kind === 'servicePoint' ? 'Service Point' : 'Signal'}: ${journeyPointLabel(point)}`
      : '';
  });
  protected readonly sharedWith = computed(() => {
    const servicePoint = this.selectedServicePoint();
    return servicePoint
      ? sharingLocationCode(this.journeyPoints(), servicePoint).map(
          (other) => `${journeyPointLabel(other)} at ${other.location} m`,
        )
      : [];
  });

  protected readonly matches = computed(() =>
    this.journeyPoints()
      .filter((point) => matchesSearch(point, this.query()))
      .slice(0, MAX_MATCHES),
  );
  protected readonly servicePointCount = computed(
    () => this.journeyPoints().filter((point) => point.kind === 'servicePoint').length,
  );
  protected readonly signalCount = computed(
    () => this.journeyPoints().length - this.servicePointCount(),
  );

  protected readonly label = journeyPointLabel;
  protected readonly longPress = LONG_PRESS;

  protected cardId(key: string): string {
    return `journey-card-${key}`;
  }

  protected select(key: string): void {
    if (key !== this.selectedKey()) {
      this.locationCodeError.set(undefined);
      this.foundKey.set(undefined);
    }
    this.selectedKey.set(key);
  }

  protected jumpTo(point: JourneyPoint): void {
    this.select(point.key);
    this.foundKey.set(point.key);
    // Wait for the sidebar to open, which narrows the list, before scrolling.
    setTimeout(() =>
      this.host.nativeElement
        .querySelector(`[id="${this.cardId(point.key)}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }

  protected drop(event: CdkDragDrop<unknown, unknown, string>): void {
    if (event.previousIndex !== event.currentIndex) {
      this.store.moveJourneyPoint(event.item.data, event.currentIndex);
    }
  }

  /** A refused code keeps its message until the code changes again. Other fields still apply. */
  protected setLocationCode(key: string, code: LocationCode): void {
    this.locationCodeError.set(describeRefusal(code, this.store.setLocationCode(key, code)));
  }

  protected close(): void {
    this.selectedKey.set(undefined);
    this.foundKey.set(undefined);
    this.locationCodeError.set(undefined);
  }
}

function describeRefusal(
  code: LocationCode,
  refusal: LocationCodeRefusal | undefined,
): string | undefined {
  switch (refusal?.reason) {
    case undefined:
      return undefined;
    case 'locationCodeIncomplete':
      return 'A location code needs a country code and a primary location code.';
    case 'locationCodeInUse':
      return `${code.countryCode.trim()} ${code.primaryLocationCode.trim()} is already the location code of ${refusal.usedBy}.`;
  }
}
