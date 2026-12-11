const ID_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** `count` letters and digits, each picked with `random`, which gives a number from 0 up to 1. */
export function randomCharacters(count: number, random: () => number): string {
  return Array.from(
    { length: count },
    () => ID_CHARACTERS[Math.floor(random() * ID_CHARACTERS.length)],
  ).join('');
}
