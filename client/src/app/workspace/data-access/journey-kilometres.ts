import { placeKilometres, type KilometreAnchor } from '../domain';
import {
  ensureChild,
  formatLocation,
  insertionPoint,
  SIGNAL,
  TIMING_POINT,
  type LocatedKind,
} from './journey-locations';
import type { IndexedJourneyPoint } from './journey-projection';
import {
  firstChild,
  kilometreReferencePoints,
  referencePointKilometre,
  referencePointLocation,
  referencePointsAt,
  type SegmentNodes,
} from './sfera-xml-lookup';
import { insertTree, putIn, removeElement, takeOut } from './xml-edit';

/**
 * The Kilometre reference of a JourneyPoint is the KilometreReferencePoints at exactly its
 * location in its own SegmentProfile, and they belong to it (client ADR 0005). Every edit that
 * places a JourneyPoint detaches them before the locations change and attaches them to the new
 * location afterwards, all JourneyPoints of one edit together, so that no result depends on order.
 */

// The children that the XSD sequence puts after SP_ContextInformation.
const AFTER_SP_CONTEXT_INFORMATION = ['SP_NextSP'];

const KILOMETRE_REFERENCE_POINT: LocatedKind = {
  name: 'KilometreReferencePoint',
  locationOf: referencePointLocation,
  later: [
    'LineAndTrackIdentifier',
    'NetworkSpecificPoint',
    'NetworkSpecificArea',
    'NetworkSpecificCharacteristics',
    'DecisiveGradientArea',
  ],
};

/** The KilometreReferencePoints of a JourneyPoint, taken out of their document with their whitespace. */
export type DetachedReferences = readonly (readonly Node[])[];

/** Where a JourneyPoint's reference points go. */
export interface ReferencePlacement {
  /** Undefined for a JourneyPoint that is new. */
  readonly detached?: DetachedReferences;
  readonly location: number;
  /**
   * A new JourneyPoint gets a reference point when it has none: the typed value, or else the
   * interpolated one. Without anchors and without a typed value it gets none.
   */
  readonly added?: { readonly typed?: number };
}

/** The TimingPoint or Signal element of the JourneyPoint. */
export function pointElement(entry: IndexedJourneyPoint): Element {
  return 'signal' in entry ? entry.signal : entry.nodes.timingPoint;
}

function pointLocation(element: Element): number {
  return (element.localName === 'Signal' ? SIGNAL : TIMING_POINT).locationOf(element);
}

/** The TimingPoint and Signal elements that have a card in the SegmentProfile. */
function pointElements(segment: SegmentNodes): Element[] {
  return [...segment.servicePoints.map(({ timingPoint }) => timingPoint), ...segment.signals];
}

/**
 * Takes the reference points of the moving JourneyPoints out of the document, before any location
 * changes. A reference point that another JourneyPoint at its location keeps stays, and the mover
 * takes a copy. Of several movers at one location, the first takes the originals and the others
 * copies. The result is by the JourneyPoint's TimingPoint or Signal element.
 */
export function detachReferences(
  segment: SegmentNodes,
  movers: readonly Element[],
): Map<Element, DetachedReferences> {
  const all = pointElements(segment);
  const taken = new Map<number, Element[]>();
  const detached = new Map<Element, DetachedReferences>();
  for (const mover of movers) {
    const location = pointLocation(mover);
    if (Number.isNaN(location)) {
      continue;
    }
    const kept = all.some((other) => !movers.includes(other) && pointLocation(other) === location);
    const original = taken.get(location);
    const points = original ?? referencePointsAt(segment.segmentProfile, location);
    if (kept || original) {
      detached.set(
        mover,
        points.map((point) => [point.cloneNode(true)]),
      );
    } else {
      taken.set(location, points);
      detached.set(mover, points.map(takeOut));
    }
  }
  return detached;
}

/**
 * Puts the reference points at the new locations in the SegmentProfile, among their siblings in
 * location order. A JourneyPoint with one reference point gets a `kmRef` interpolated from the
 * reference points that stay in the document, which are those of the JourneyPoints that did not
 * move and the kilometre boards. One with several keeps its values.
 */
export function attachReferences(
  segmentProfile: Element,
  placements: readonly ReferencePlacement[],
): void {
  const interpolated = placements.filter(needsInterpolation);
  const anchors = anchorsOf(segmentProfile);
  const values = placeKilometres(
    anchors,
    interpolated.map(({ location }) => location),
  );
  for (const placement of placements) {
    const value = values[interpolated.indexOf(placement)];
    const { detached = [], location } = placement;
    if (detached.length === 0) {
      const kmRef = placement.added && (placement.added.typed ?? value);
      if (kmRef !== undefined) {
        createReferencePoint(segmentProfile, formatLocation(location), kmRef);
      }
      continue;
    }
    for (const nodes of detached) {
      const point = nodes.find((node): node is Element => node.nodeType === Node.ELEMENT_NODE);
      if (!point) {
        continue;
      }
      point.setAttribute('location', formatLocation(location));
      if (detached.length === 1 && value !== undefined) {
        writeKilometre(point, value);
      }
      const container = contextInformation(segmentProfile);
      putIn(container, nodes, insertionPoint(container, KILOMETRE_REFERENCE_POINT, location));
    }
  }
}

/** The SP_ContextInformation, created at the position the XSD sequence requires when missing. */
function contextInformation(segmentProfile: Element): Element {
  return ensureChild(segmentProfile, 'SP_ContextInformation', AFTER_SP_CONTEXT_INFORMATION);
}

/** Detaches the reference points of one moving JourneyPoint. */
export function detachReferencesOf(entry: IndexedJourneyPoint): DetachedReferences | undefined {
  const element = pointElement(entry);
  return detachReferences(entry.segment, [element]).get(element);
}

/** Whether the JourneyPoint gets a kilometre from the anchors: it has one reference point or is new. */
function needsInterpolation({ detached, added }: ReferencePlacement): boolean {
  return added ? added.typed === undefined : detached?.length === 1;
}

/** The reference points in the document with a location and a `kmRef`, in document order. */
function anchorsOf(segmentProfile: Element): KilometreAnchor[] {
  return kilometreReferencePoints(segmentProfile)
    .map((point) => ({
      location: referencePointLocation(point),
      kmRef: referencePointKilometre(point),
    }))
    .filter(({ location, kmRef }) => Number.isFinite(location) && Number.isFinite(kmRef));
}

/** Writes the `kmRef` unless it already has that value, so that an unchanged text stays. */
function writeKilometre(point: Element, kmRef: number): void {
  const reference = firstChild(point, 'KM_Reference');
  if (reference && referencePointKilometre(point) !== kmRef) {
    reference.setAttribute('kmRef', String(kmRef));
  }
}

/** Writes a new reference point, marked virtual as TMS marks the ones that are no physical board. */
function createReferencePoint(segmentProfile: Element, location: string, kmRef: number): void {
  const container = contextInformation(segmentProfile);
  insertTree(
    container,
    {
      name: 'KilometreReferencePoint',
      attributes: { location },
      children: [
        { name: 'KM_Reference', attributes: { kmRef: String(kmRef), virtualMarker: 'true' } },
      ],
    },
    insertionPoint(container, KILOMETRE_REFERENCE_POINT, Number(location)),
  );
}

/**
 * Replaces the Kilometre references of the JourneyPoint without moving it: a value that is new
 * gets a reference point, a value that is gone loses its reference point and the others keep
 * theirs. A reference point whose `kmRef` is not a number stays.
 */
export function replaceKilometreReferences(
  entry: IndexedJourneyPoint,
  values: readonly number[],
): void {
  const element = pointElement(entry);
  const location = pointLocation(element);
  if (Number.isNaN(location)) {
    return;
  }
  const wanted = values.filter(Number.isFinite);
  for (const point of referencePointsAt(entry.segment.segmentProfile, location)) {
    const kmRef = referencePointKilometre(point);
    if (Number.isNaN(kmRef)) {
      continue;
    }
    const index = wanted.indexOf(kmRef);
    if (index < 0) {
      removeElement(point);
    } else {
      wanted.splice(index, 1);
    }
  }
  // The new reference point states the location as the JourneyPoint does.
  const written =
    (element.localName === 'Signal' ? firstChild(element, 'Signal_ID') : element)?.getAttribute(
      'location',
    ) ?? formatLocation(location);
  for (const kmRef of wanted) {
    createReferencePoint(entry.segment.segmentProfile, written, kmRef);
  }
}

/**
 * The reference points to remove with a deleted JourneyPoint: those at its location, unless
 * another JourneyPoint of the SegmentProfile sits there too and keeps them.
 */
export function referencePointsToDelete(entry: IndexedJourneyPoint): Element[] {
  const element = pointElement(entry);
  const location = pointLocation(element);
  if (Number.isNaN(location)) {
    return [];
  }
  const shared = pointElements(entry.segment).some(
    (other) => other !== element && pointLocation(other) === location,
  );
  return shared ? [] : referencePointsAt(entry.segment.segmentProfile, location);
}
