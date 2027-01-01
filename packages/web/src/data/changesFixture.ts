import type { ChangedFile } from '@leo/core/api';
import type { CheckResult } from '@leo/core/executor';

/** What a job changed and how its checks went, for stories and tests. */

export const LIMITER: ChangedFile = {
  path: 'src/auth/limiter.ts',
  status: 'modified',
  added: 3,
  removed: 1,
  hunks: [
    [
      { kind: 'context', old: 12, new: 12, text: 'export const allow = async (key: string) => {' },
      { kind: 'delete', old: 13, new: null, text: '  return true;' },
      { kind: 'add', old: null, new: 13, text: '  const count = await redis.incr(key);' },
      { kind: 'add', old: null, new: 14, text: '  return count <= LIMIT;' },
      { kind: 'context', old: 14, new: 15, text: '};' },
    ],
    [
      {
        kind: 'add',
        old: null,
        new: 41,
        text: `// ${'A long line stays in one piece. '.repeat(6)}`,
      },
    ],
  ],
};

/** A file of each kind that has no lines to show. */
export const WITHOUT_LINES = {
  binary: { path: 'logo.png', status: 'modified', added: null, removed: null, hunks: null },
  long: { path: 'pnpm-lock.yaml', status: 'modified', added: 9120, removed: 840, hunks: null },
  renamed: {
    path: 'src/auth/session.ts',
    oldPath: 'src/session.ts',
    status: 'renamed',
    added: 0,
    removed: 0,
    hunks: [],
  },
} as const satisfies Readonly<Record<string, ChangedFile>>;

export const FAILED: readonly CheckResult[] = [
  {
    name: 'Tests',
    exitCode: 1,
    durationMs: 8400,
    output:
      'FAIL  test/limiter.test.ts > counts each address\nAssertionError: expected 200 to be 429\n\n  Tests  1 failed | 211 passed (212)',
  },
  { name: 'Lint', exitCode: 0, durationMs: 3100, output: 'All good' },
];
