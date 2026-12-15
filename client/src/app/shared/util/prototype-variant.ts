// PROTOTYPE: the `?variant=` search param as a signal, shared by the switcher and the page it
// switches. Throwaway with the prototype.
import { signal } from '@angular/core';

function readVariant(): string {
  return new URLSearchParams(window.location.search).get('variant') ?? 'A';
}

const variant = signal(readVariant());

/** The current prototype variant key, from `?variant=`. */
export const prototypeVariant = variant.asReadonly();

/** Sets the variant and writes it to the URL, so the variant is shareable and survives a reload. */
export function setPrototypeVariant(key: string): void {
  const url = new URL(window.location.href);
  url.searchParams.set('variant', key);
  window.history.replaceState(window.history.state, '', url);
  variant.set(key);
}
