// PROTOTYPE for #50. Three variants of showing the Kilometre instead of the location, switched
// by `?variant=` on the Journey view. Throwaway: the winner is rewritten properly.
import type { JourneyPosition } from './journey-points';

export type KilometreVariant = 'A' | 'B' | 'C';

export const KILOMETRE_VARIANTS: readonly {
  readonly key: KilometreVariant;
  readonly name: string;
}[] = [
  { key: 'A', name: 'Column swap · 3 decimals · km field with metre hint' },
  { key: 'B', name: 'Kilometre first · 1 decimal like das_client · km and m fields' },
  { key: 'C', name: 'Kilometre axis · decimals as in the file · km field only' },
];

/** One kilometre as text, without the "km" word. */
export function formatKilometre(km: number, variant: KilometreVariant): string {
  switch (variant) {
    case 'A':
      return km.toFixed(3);
    case 'B':
      return km.toFixed(1);
    case 'C': {
      const text = String(Math.round(km * 10000) / 10000);
      return text.includes('.') ? text : `${text}.0`;
    }
  }
}

export type PositionText =
  | { readonly kind: 'km'; readonly values: readonly string[] }
  | { readonly kind: 'm'; readonly value: string };

/** The Kilometre(s) of a JourneyPoint, or its metre location when it has no reference point. */
export function positionText(point: JourneyPosition, variant: KilometreVariant): PositionText {
  const kilometres = point.kilometres ?? [];
  return kilometres.length > 0
    ? { kind: 'km', values: kilometres.map((km) => formatKilometre(km, variant)) }
    : { kind: 'm', value: `${point.location} m` };
}

/** One line of text for a position, such as "km 52.423", "km 3.700 · km 0.000" or "1283.2 m". */
export function positionLabel(point: JourneyPosition, variant: KilometreVariant): string {
  const text = positionText(point, variant);
  return text.kind === 'km' ? text.values.map((value) => `km ${value}`).join(' · ') : text.value;
}
