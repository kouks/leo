import { describe, expect, it } from 'vitest';

import type { CheckResult } from '@leo/core/executor';

import { checksLine, resultOf } from './checkResult';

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

const passed = (output: string) => resultOf({ name: 'Tests', exitCode: 0, durationMs: 1, output });

it.each([
  [
    'Vitest',
    ' Test Files  25 passed (25)\n      Tests  210 passed | 2 skipped (212)',
    '210 passed',
  ],
  ['Jest', 'Test Suites: 1 passed, 1 total\nTests:       12 passed, 12 total', '12 passed'],
  ['node:test', '# tests 3\n# suites 0\n# pass 3\n# fail 0', '3 passed'],
  ['something else', 'All good', 'Passed'],
  ['several runs', 'Tests  2 passed (2)\nTests  3 passed (3)', 'Passed'],
])('says how many tests passed in %s', (_runner, output, result) => {
  expect(passed(output)).toBe(result);
});

it('goes by the exit code, whatever the output says', () => {
  expect(passed(VITEST)).toBe('207 passed');
});

describe('all checks in a line', () => {
  const check = (name: string, exitCode = 0, output = ''): CheckResult => ({
    ...{ name, exitCode, output },
    durationMs: 1,
  });
  const TESTS = check('Tests', 0, 'Tests  212 passed (212)');

  it.each<[string, readonly CheckResult[]]>([
    ['', []],
    ['Lint passed', [check('Lint')]],
    ['212 tests, lint and types passed', [TESTS, check('Lint'), check('Types')]],
    ['3 of 212 tests failed, lint passed', [check('Tests', 1, VITEST), check('Lint')]],
    ['Lint and types failed, 212 tests passed', [check('Lint', 1), TESTS, check('Types', 2)]],
    ['Type check and E2E passed', [check('Type check'), check('E2E')]],
  ])('says "%s"', (line, checks) => {
    expect(checksLine(checks)).toBe(line);
  });
});
