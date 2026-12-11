import { expect, test } from 'vitest';
import { repeats } from './repeats';

test('each item after the first with the same key is a repeat of that first item', () => {
  const a1 = { key: 'a', n: 1 };
  const b1 = { key: 'b', n: 2 };
  const a2 = { key: 'a', n: 3 };
  const a3 = { key: 'a', n: 4 };

  expect(repeats([a1, b1, a2, a3], ({ key }) => key)).toEqual([
    { item: a2, first: a1 },
    { item: a3, first: a1 },
  ]);
});

test('items with different keys give no repeat', () => {
  expect(repeats(['a', 'b', 'A', '__proto__'], (item) => item)).toEqual([]);
});
