import type { Activity, RunEnd } from '@leo/core/activity';

import { FAILED, PASSED } from './changesFixture';

/** What jobs did, for stories and tests. */

type Said = readonly [text: string, code?: string];

/** A run of a step, from its start. Without an end it is still at work. */
export type Tale = {
  readonly run: readonly [step: string, round: number];
  readonly said?: readonly Said[];
  readonly end?: readonly [text: string, end: RunEnd];
};

const START = Date.parse('2026-01-05T12:31:00.000Z');

/** What the owner says, as the server puts it. */
const OWNER = 'You: ';

const linesOf = ({ run: [step, round], said = [], end }: Tale) => {
  const run = { step, round };
  const words: readonly Said[] = [['Started'], ...said];
  return [
    ...words.map(([text, code]) => ({
      ...{ run, text },
      ...(code !== undefined && { code }),
      ...(text.startsWith(OWNER) && { isFromOwner: true }),
    })),
    ...(end === undefined ? [] : [{ run, text: end[0], end: end[1] }]),
  ];
};

/** Something happens every minute. A text of its own is about the job itself. Newest first. */
export const activityOf = (tales: readonly (Tale | string)[]): readonly Activity[] =>
  tales
    .flatMap((tale): readonly Omit<Activity, 'seq' | 'at'>[] =>
      typeof tale === 'string' ? [{ text: tale }] : linesOf(tale),
    )
    .map((line, index) => ({
      seq: index + 1,
      at: new Date(START + index * 60_000).toISOString(),
      ...line,
    }))
    .reverse();

/** How a run ended that sent the job on. */
export const on = (outcome: string, to: string | null, note: string | null = null): RunEnd => ({
  ...{ outcome, to, note },
  isBack: false,
});
const back = (outcome: string, note: string): RunEnd => ({
  ...{ outcome, note },
  to: 'build',
  isBack: true,
});

const TESTS: Said = ['Running', 'npm test'];
const LINT: Said = ['Running', 'npm run lint'];

export const SPEC_RUN: Tale = {
  run: ['spec', 1],
  said: [['Read the ticket'], ['Read', 'src/auth/session.ts']],
  end: ['Done', on('ok', 'build', 'Counts per account and per IP address')],
};

const BUILD: Tale = {
  run: ['build', 1],
  said: [['Edited', 'src/auth/limiter.ts'], ['Edited', 'src/routes/login.ts'], TESTS],
  end: ['Done', on('ok', 'checks', 'Added a limiter to the login route')],
};

export const FAILED_RUN: Tale = {
  run: ['checks', 1],
  said: [TESTS, LINT],
  end: ['Failed', { ...back('fail', '1 of 212 tests failed'), checks: FAILED }],
};

export const SENT_BACK_RUN: Tale = {
  run: ['review', 1],
  said: [['Read the diff'], ['Read', 'src/auth/limiter.ts']],
  end: ['Changes requested', back('changes', 'The limiter also counts successful logins')],
};

export const WORKING_RUN: Tale = { run: ['build', 3], said: [['Edited', 'src/auth/limiter.ts']] };

/** A job that was sent back twice: by its checks, and then by its review. */
export const SENT_BACK_TWICE = activityOf([
  BUILD,
  FAILED_RUN,
  {
    run: ['build', 2],
    said: [['Edited', 'test/limiter.test.ts'], TESTS],
    end: ['Done', on('ok', 'checks', 'Fixed the window of the limiter')],
  },
  {
    run: ['checks', 2],
    said: [TESTS, LINT],
    end: ['Passed', { ...on('pass', 'review'), checks: PASSED }],
  },
  SENT_BACK_RUN,
  WORKING_RUN,
]);
