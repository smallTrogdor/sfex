// PROTOTYPE (prototype/add-flow-main): rules for adding a Service Point or Signal.

import type { StopSkipPass } from './journey-values';

/** Every field of a new Service Point or Signal, filled in before it is placed. */
export type JourneyPointDraft =
  | {
      readonly kind: 'servicePoint';
      readonly name: string;
      readonly abbreviation: string;
      readonly countryCode: string;
      readonly primaryLocationCode: string;
      readonly stopSkipPass: StopSkipPass;
    }
  | {
      readonly kind: 'signal';
      readonly signalName: string;
      readonly functions: readonly string[];
    };

/** New Service Points use this country code. */
export const NEW_SERVICE_POINT_COUNTRY = 'CH';

const ID_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** `TP_` followed by 20 random letters and digits. */
export function generateTimingPointId(random: () => number): string {
  return `TP_${randomCharacters(20, random)}`;
}

/** `SIG_` followed by 20 random letters and digits. */
export function generateSignalId(random: () => number): string {
  return `SIG_${randomCharacters(20, random)}`;
}

/** The lowest five-digit primary location code that is not in `used`. */
export function nextPrimaryLocationCode(used: ReadonlySet<string>): string {
  for (let code = 1; code < 100000; code++) {
    const candidate = String(code).padStart(5, '0');
    if (!used.has(candidate)) {
      return candidate;
    }
  }
  return '';
}

function randomCharacters(count: number, random: () => number): string {
  return Array.from(
    { length: count },
    () => ID_CHARACTERS[Math.floor(random() * ID_CHARACTERS.length)],
  ).join('');
}
