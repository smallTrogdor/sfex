import type { JourneyPoint, SegmentBoundary } from '../../domain';

/** A card of the list, or the ghost card of a JourneyPoint being placed when `point` is missing. */
export interface ListEntry {
  readonly key: string;
  readonly point?: JourneyPoint;
}

/** The side line of a SegmentProfile with cards, in the margin column of the card list. */
interface SideLine {
  readonly kind: 'sideLine';
  readonly key: string;
  readonly boundary: SegmentBoundary;
  /** The grid lines it runs between: along its cards and a ghost card among them. */
  readonly start: number;
  end: number;
}

/**
 * One item of the card list. With the Segment view on, the list also holds the side line of
 * every SegmentProfile with cards and a small row for every SegmentProfile without cards.
 */
export type ListRow =
  | { readonly kind: 'card'; readonly key: string; readonly point: JourneyPoint }
  | { readonly kind: 'ghost'; readonly key: string }
  | Readonly<SideLine>
  | { readonly kind: 'withoutCards'; readonly key: string; readonly boundary: SegmentBoundary };

/**
 * Puts the Segment boundaries between the entries of the card list, in JourneyProfile order. A
 * side line comes right before its first card. The ghost card counts for the side line of the
 * card above it, or of the card below it when it is first, which is where it would land.
 */
export function layOutSegmentView(
  entries: readonly ListEntry[],
  boundaries: readonly SegmentBoundary[],
): readonly ListRow[] {
  const rows: ListRow[] = [];
  /** The first Segment boundary that has no row yet. */
  let next = 0;
  /** The grid row of the next card or row of a SegmentProfile without cards. */
  let gridRow = 1;
  let sideLine: SideLine | undefined;
  const addWithoutCards = (until: number) => {
    for (; next < until; next++, gridRow++) {
      const boundary = boundaries[next];
      rows.push({ kind: 'withoutCards', key: boundaryKey(boundary), boundary });
    }
  };

  entries.forEach(({ key, point }, index) => {
    const owner = point ?? entries[index - 1]?.point ?? entries[index + 1]?.point;
    if (owner && owner.segmentIndex >= next && owner.segmentIndex < boundaries.length) {
      addWithoutCards(owner.segmentIndex);
      const boundary = boundaries[next++];
      sideLine = {
        kind: 'sideLine',
        key: boundaryKey(boundary),
        boundary,
        start: gridRow,
        end: gridRow,
      };
      rows.push(sideLine);
    }
    rows.push(point ? { kind: 'card', key, point } : { kind: 'ghost', key });
    gridRow += 1;
    if (sideLine) {
      sideLine.end = gridRow;
    }
  });
  addWithoutCards(boundaries.length);
  return rows;
}

function boundaryKey({ segmentIndex }: SegmentBoundary): string {
  return `segment-boundary-${segmentIndex}`;
}
