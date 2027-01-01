import { expect, it } from 'vitest';

import { resultOf } from './checkResult';

const failed = (output: string) => resultOf({ name: 'Tests', exitCode: 1, durationMs: 1, output });

const VITEST = ` Test Files  1 failed | 24 passed (25)
      Tests  3 failed | 207 passed | 2 skipped (212)
   Start at  15:43:40`;

it.each([
  ['Vitest', VITEST, '3 of 212 failed'],
  [
    'Jest',
    'Test Suites: 1 failed, 1 total\nTests:       1 failed, 11 passed, 12 total',
    '1 of 12 failed',
  ],
  ['node:test', '# tests 3\n# suites 0\n# pass 2\n# fail 1\n# cancelled 0', '1 of 3 failed'],
  ['node:test in a terminal', 'ℹ tests 3\nℹ pass 1\nℹ fail 2', '2 of 3 failed'],
])('says how many tests failed in %s', (_runner, output, result) => {
  expect(failed(output)).toBe(result);
});

it.each([
  ['something else', 'sum.js: no semicolon'],
  ['nothing', ''],
  ['tests that passed, before something else failed', '# tests 3\n# pass 3\n# fail 0\nToo slow'],
  ['several runs', `${VITEST}\n${VITEST}`],
])('only says that it failed when the output has %s', (_what, output) => {
  expect(failed(output)).toBe('Failed');
});

it('goes by the exit code, whatever the output says', () => {
  expect(resultOf({ name: 'Tests', exitCode: 0, durationMs: 1, output: VITEST })).toBe('Passed');
});
