import { describe, expect, it } from 'vitest';

import { PAGES, PAGES_INPUT, REPOSITORY_INPUT, TICKET, TICKET_INPUT } from '@/data/newJobFixture';

import { firstGap, NOTHING, refsOf } from './given';

const TYPED = { text: 'LIN-4', found: [] };
const OPTIONAL = { ...TICKET_INPUT, isRequired: false };

describe('firstGap', () => {
  it.each([
    [
      'a required input without anything',
      { input: TICKET_INPUT, given: NOTHING },
      'Missing Linear ticket',
    ],
    [
      'one that is empty but for spaces',
      { input: TICKET_INPUT, given: { text: ' ', found: [] } },
      'Missing Linear ticket',
    ],
    [
      'something that stands for nothing',
      { input: OPTIONAL, given: TYPED },
      'Unknown Linear ticket',
    ],
    ['nothing in an input that may be empty', { input: OPTIONAL, given: NOTHING }, null],
    [
      'something that Leo found',
      { input: TICKET_INPUT, given: { ...TYPED, found: [TICKET] } },
      null,
    ],
    [
      'a required input that is off',
      { input: TICKET_INPUT, given: { ...TYPED, found: [TICKET] }, offReason: 'Linear is off' },
      'Linear is off',
    ],
    ['any other that is off', { input: OPTIONAL, given: TYPED, offReason: 'Linear is off' }, null],
  ])('with %s', (_name, field, gap) => {
    expect(firstGap([field])).toBe(gap);
  });

  it('names the first', () => {
    const fields = [PAGES_INPUT, REPOSITORY_INPUT, TICKET_INPUT];
    expect(firstGap(fields.map((input) => ({ input, given: NOTHING })))).toBe(
      'Missing GitHub repository',
    );
  });
});

it('sends what was found, and nothing of what is off or empty', () => {
  const fields = [
    { input: TICKET_INPUT, given: { text: 'https://linear.app/…', found: [TICKET] } },
    { input: PAGES_INPUT, given: { text: '', found: PAGES } },
    { input: REPOSITORY_INPUT, given: NOTHING },
  ];
  expect(refsOf(fields)).toEqual({ ticket: ['LIN-482'], docs: ['1', '2'] });
  expect(refsOf(fields.map((field) => ({ ...field, offReason: 'Off' })))).toEqual({});
});
