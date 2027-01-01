import { expect, it } from 'vitest';

import { ago } from './ago';

const NOW = Date.parse('2026-01-05T12:00:00.000Z');

it.each([
  ['2026-01-05T12:00:30.000Z', 'now'],
  ['2026-01-05T11:59:01.000Z', 'now'],
  ['2026-01-05T11:59:00.000Z', '1 min'],
  ['2026-01-05T11:00:01.000Z', '59 min'],
  ['2026-01-05T11:00:00.000Z', '1 h'],
  ['2026-01-04T12:00:01.000Z', '23 h'],
  ['2026-01-04T12:00:00.000Z', '1 d'],
  ['2025-12-01T12:00:00.000Z', '35 d'],
])('says how long ago %s was', (at, words) => {
  expect(ago(at, NOW)).toBe(words);
});
