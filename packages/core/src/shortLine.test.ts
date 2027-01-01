import { expect, it } from 'vitest';

import { shortLine } from './shortLine';

it.each([
  ['', ''],
  ['\n  npm test\nnpm run lint', 'npm test'],
  ['x'.repeat(160), 'x'.repeat(160)],
  [`${'x'.repeat(159)} yz`, `${'x'.repeat(159)}…`],
])('keeps the first line of %j, cut if it is long', (text, line) => {
  expect(shortLine(text)).toBe(line);
});
