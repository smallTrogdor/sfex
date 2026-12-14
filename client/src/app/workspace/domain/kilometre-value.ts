/** The number the user typed as a Kilometre reference, or undefined when the text is not a number. */
export function parseKilometre(text: string): number | undefined {
  const trimmed = text.trim();
  const value = Number(trimmed);
  return trimmed !== '' && Number.isFinite(value) ? value : undefined;
}
