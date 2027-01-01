import { expect, it } from 'vitest';

import type { Activity } from '@leo/core/activity';

import { activityOf, SENT_BACK_TWICE, SPEC_RUN, WORKING_RUN } from '@/data/activityFixture';

import { partsOf, runCounts } from './activityParts';

/** Each part in a line: a run with its round and how many lines it has, or the words of a line. */
const outline = (activity: readonly Activity[]) =>
  partsOf(activity).map((part) =>
    'lines' in part
      ? `${part.step} ${part.round}: ${part.lines.length}, ${part.ending?.text ?? 'at work'}`
      : part.text,
  );

it('has one part for each run, newest first, and a round where there are several', () => {
  expect(outline(SENT_BACK_TWICE)).toEqual([
    'build 3: 2, at work',
    'review null: 4, Changes requested',
    'checks 2: 4, Passed',
    'build 2: 4, Done',
    'checks 1: 4, Failed',
    'build 1: 5, Done',
  ]);
});

it('keeps a run in one piece when its job was paused, where it began', () => {
  const run = { step: 'build', round: 1 };
  const activity = activityOf([SPEC_RUN, { run: ['build', 1] }, 'Paused by you', 'Resumed']);
  const edit = { seq: 9, at: '2026-01-05T12:50:00.000Z', text: 'Edited', code: 'b.ts', run };
  expect(outline([edit, ...activity])).toEqual([
    'Resumed',
    'Paused by you',
    'build null: 2, at work',
    'spec null: 4, Done',
  ]);
});

it('names a run after its first line, so a new line makes no other run of it', () => {
  const idsOf = (activity: readonly Activity[]) =>
    partsOf(activity).flatMap((part) => ('lines' in part ? part.id : []));
  const whole = activityOf([SPEC_RUN, WORKING_RUN]);
  expect(idsOf(whole)).toEqual([5, 1]);
  expect(idsOf(whole.slice(1))).toEqual([5, 1]);
  expect(partsOf([])).toEqual([]);
});

it('counts how often each step ran', () => {
  expect(runCounts(SENT_BACK_TWICE)).toEqual({ build: 3, checks: 2, review: 1 });
  expect(runCounts(activityOf(['Stopped by you']))).toEqual({});
});
