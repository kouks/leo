import { expect, it } from 'vitest';

import { usageOf } from './usage';

it.each([
  [0, null],
  [820, '820 tokens'],
  [1400, '1.4k tokens'],
  [184_321, '184k tokens'],
  [1_240_000, '1.2M tokens'],
])('puts %i as %s', (tokens, text) => {
  expect(usageOf(tokens)).toBe(text);
});
