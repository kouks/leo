import type { ChangeCount } from '@leo/core/activity';
import type { ChangedFile, DiffLine, JobDiff } from '@leo/core/api';
import type { CheckResult } from '@leo/core/executor';

/** What a job changed and how its checks went, for stories and tests. */

const KINDS = { '+': 'add', '-': 'delete', ' ': 'context' } as const;

/** A file with one change, which begins at that line. Each line has its sign: `+const a = 1;`. */
export const fileOf = (path: string, first: number, lines: readonly string[]): ChangedFile => {
  const numberOf = (index: number, other: string) =>
    lines[index]?.startsWith(other)
      ? null
      : first + lines.slice(0, index).filter((line) => !line.startsWith(other)).length;
  const hunk = lines.map((line, index): DiffLine => {
    const kind = KINDS[line.charAt(0) as keyof typeof KINDS];
    return { kind, old: numberOf(index, '+'), new: numberOf(index, '-'), text: line.slice(1) };
  });
  const count = (wanted: DiffLine['kind']) => hunk.filter(({ kind }) => kind === wanted).length;
  return {
    ...{ path, hunks: [hunk], added: count('add'), removed: count('delete') },
    status: count('context') + count('delete') === 0 ? 'added' : 'modified',
  };
};

export const countOf = ({ files }: JobDiff): ChangeCount => ({
  files: files.length,
  added: files.reduce((sum, { added }) => sum + (added ?? 0), 0),
  removed: files.reduce((sum, { removed }) => sum + (removed ?? 0), 0),
});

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

export const PASSED: readonly CheckResult[] = [
  { name: 'Tests', exitCode: 0, durationMs: 8600, output: '  Tests  212 passed (212)' },
  { name: 'Lint', exitCode: 0, durationMs: 3100, output: 'All good' },
  { name: 'Types', exitCode: 0, durationMs: 5200, output: '' },
];
