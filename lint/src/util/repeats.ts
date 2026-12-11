/** An item whose key an earlier item also has, with the first item that has that key. */
export interface Repeat<Item> {
  readonly item: Item;
  readonly first: Item;
}

/**
 * Returns each item after the first with the same key, in the order of the items. Keys compare as
 * exact strings.
 */
export function repeats<Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string,
): Repeat<Item>[] {
  const firsts = new Map<string, Item>();
  const found: Repeat<Item>[] = [];
  for (const item of items) {
    const key = keyOf(item);
    const first = firsts.get(key);
    if (first === undefined) {
      firsts.set(key, item);
    } else {
      found.push({ item, first });
    }
  }
  return found;
}
