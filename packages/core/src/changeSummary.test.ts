import { expect, it } from 'vitest';

import type { JobDiff } from './api';
import { summarizeChange } from './changeSummary';

it('has what each file gained, and says where that is not known', () => {
  const readable = { path: 'a.test.ts', status: 'modified', added: 2, removed: 1 } as const;
  const binary = { path: 'logo.png', status: 'added', added: null, removed: null } as const;
  const hunks = [
    [
      { kind: 'context', old: 1, new: 1, text: 'describe()' },
      { kind: 'delete', old: 2, new: null, text: 'it()' },
      { kind: 'add', old: null, new: 2, text: 'it.skip()' },
    ],
    [{ kind: 'add', old: null, new: 9, text: 'done()' }],
  ] as const;
  const diff: JobDiff = {
    files: [
      { ...readable, hunks },
      { ...binary, hunks: null },
    ],
    isCut: true,
  };
  expect(summarizeChange(diff)).toEqual({
    files: [
      { ...readable, addedLines: ['it.skip()', 'done()'] },
      { ...binary, addedLines: null },
    ],
    isCut: true,
  });
});
