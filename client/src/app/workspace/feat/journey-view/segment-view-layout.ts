import type { JourneyPoint, SegmentBoundary } from '../../domain';

/** A Row of the list, or the ghost row of a JourneyPoint being placed when `point` is missing. */
export interface ListEntry {
  readonly key: string;
  readonly point?: JourneyPoint;
}

/** The Range line of a SegmentProfile with Rows, in the margin column of the list of Rows. */
interface RangeLine {
  readonly kind: 'rangeLine';
  readonly key: string;
  readonly boundary: SegmentBoundary;
  /** The grid lines it runs between: along its Rows and a ghost row among them. */
  readonly start: number;
  end: number;
}

/**
 * One item of the list of Rows. With the Segment view on, the list also holds the Range line of
 * every SegmentProfile with Rows and a small placeholder for every SegmentProfile without Rows.
 */
export type ListItem =
  | { readonly kind: 'row'; readonly key: string; readonly point: JourneyPoint }
  | { readonly kind: 'ghost'; readonly key: string }
  | Readonly<RangeLine>
  | { readonly kind: 'withoutRows'; readonly key: string; readonly boundary: SegmentBoundary };

/**
 * Puts the Segment boundaries between the entries of the list of Rows, in JourneyProfile order. A
 * Range line comes right before its first Row. The ghost row counts for the Range line of the
 * Row above it, or of the Row below it when it is first, which is where it would land.
 */
export function layOutSegmentView(
  entries: readonly ListEntry[],
  boundaries: readonly SegmentBoundary[],
): readonly ListItem[] {
  const items: ListItem[] = [];
  /** The first Segment boundary that has no item yet. */
  let next = 0;
  /** The grid row of the next Row or placeholder of a SegmentProfile without Rows. */
  let gridRow = 1;
  let rangeLine: RangeLine | undefined;
  const addWithoutRows = (until: number) => {
    for (; next < until; next++, gridRow++) {
      const boundary = boundaries[next];
      items.push({ kind: 'withoutRows', key: boundaryKey(boundary), boundary });
    }
  };

  entries.forEach(({ key, point }, index) => {
    const owner = point ?? entries[index - 1]?.point ?? entries[index + 1]?.point;
    if (owner && owner.segmentIndex >= next && owner.segmentIndex < boundaries.length) {
      addWithoutRows(owner.segmentIndex);
      const boundary = boundaries[next++];
      rangeLine = {
        kind: 'rangeLine',
        key: boundaryKey(boundary),
        boundary,
        start: gridRow,
        end: gridRow,
      };
      items.push(rangeLine);
    }
    items.push(point ? { kind: 'row', key, point } : { kind: 'ghost', key });
    gridRow += 1;
    if (rangeLine) {
      rangeLine.end = gridRow;
    }
  });
  addWithoutRows(boundaries.length);
  return items;
}

function boundaryKey({ segmentIndex }: SegmentBoundary): string {
  return `segment-boundary-${segmentIndex}`;
}
