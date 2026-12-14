/**
 * Gives a function that writes a count with the singular or the plural of a noun, by the plural
 * rule of the language. French takes the singular for 0, the other languages the plural.
 */
export function countedFor(
  language: string,
): (count: number, one: string, other: string) => string {
  const rules = new Intl.PluralRules(language);
  return (count, one, other) => `${count} ${rules.select(count) === 'one' ? one : other}`;
}
