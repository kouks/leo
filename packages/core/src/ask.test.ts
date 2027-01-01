import { describe, expect, it } from 'vitest';

import { type Answer, answerProblem, type Ask } from './ask';

const ASK: Ask = {
  kind: 'question',
  prompt: 'Approve this change?',
  choices: [
    { id: 'approve', label: 'Approve' },
    { id: 'changes', label: 'Changes', needsNote: true },
  ],
};

describe('answerProblem', () => {
  it.each<[string, Answer, string | null]>([
    ['a choice', { choice: 'approve' }, null],
    ['a choice with a note it does not need', { choice: 'approve', note: 'Nice' }, null],
    ['a send-back that says why', { choice: 'changes', note: 'Too wide' }, null],
    ['a send-back without a note', { choice: 'changes' }, '"Changes" needs a note'],
    [
      'a send-back with an empty note',
      { choice: 'changes', note: ' \n' },
      '"Changes" needs a note',
    ],
    ['a choice that is not there', { choice: 'Approve' }, 'There is no choice "Approve"'],
    ['free text', { text: 'Maybe' }, 'This takes one of its choices, not free text'],
  ])('looks at %s', (_name, answer, problem) => {
    expect(answerProblem(ASK, answer)).toBe(problem);
  });

  it('lets the owner use their own words where the ask takes them', () => {
    const open = { ...ASK, takesText: true };
    expect(answerProblem(open, { text: 'Only the active ones' })).toBeNull();
    expect(answerProblem(open, { text: '  ' })).toBe('The answer is empty');
  });
});
