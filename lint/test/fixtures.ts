import { readFile } from 'node:fs/promises';

/** Reads a hand-written fixture from `test/fixtures` as bytes. */
export async function fixture(name: string): Promise<Uint8Array> {
  return readFile(new URL(`./fixtures/${name}`, import.meta.url));
}
