import { expect, it } from 'vitest';

import { PERMISSION, QUESTION } from '@/data/askFixture';

import { answeredWord } from './answeredWord';

it.each([
  [PERMISSION, { choice: 'once' }, 'Allowed once'],
  [PERMISSION, { choice: 'always' }, 'Always allowed'],
  [PERMISSION, { choice: 'deny' }, 'Denied'],
  [QUESTION, { choice: 'deny' }, 'Answered'],
  [QUESTION, { text: 'Only mine' }, 'Answered'],
])('%o and %o', (ask, answer, word) => {
  expect(answeredWord(ask, answer)).toBe(word);
});
