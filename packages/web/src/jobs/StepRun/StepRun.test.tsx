import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import {
  activityOf,
  FAILED_RUN,
  SENT_BACK_RUN,
  SPEC_RUN,
  WORKING_RUN,
} from '@/data/activityFixture';
import { jobOf, TEMPLATE } from '@/data/leoFixture';

import { partsOf } from '../activityParts';
import { StepRun, type StepRunProps } from './StepRun';

type Tale = Parameters<typeof activityOf>[0][number];

/** Shows the run that this tells of, and returns its header, which has to have that name. */
const show = (name: string, tale: Tale, props: Partial<StepRunProps> = {}) => {
  const [run] = partsOf(activityOf([tale]));
  if (run === undefined || !('lines' in run)) throw new Error('This is no run');
  const more = { steps: TEMPLATE.steps, job: jobOf(), seen: Infinity, isOpen: false };
  render(<StepRun run={run} {...more} onOpenChange={vi.fn()} {...props} />);
  return screen.getByRole('button', { name });
};

it('says in its name which run it is, how it ended and where it sent the job', () => {
  const name = 'Review round 2 Changes requested Back to Build';
  const header = show(name, { ...SENT_BACK_RUN, run: ['review', 2] });
  expect(header.textContent).toContain('The limiter also counts successful logins');
  expect(header.textContent).toMatch(/\d\d:31 – \d\d:34$/);
  expect(screen.getByText('Changes requested', { selector: 'button *' }).className).toContain(
    'bad',
  );
});

it.each<[string, Tale, readonly [name: string, gist: string]]>([
  ['a failed check', FAILED_RUN, ['Checks Failed Back to Build', '1 of 212 tests failed']],
  ['a run with a note', SPEC_RUN, ['Spec Done', 'Counts per account and per IP address']],
  [
    'a run that left no note',
    {
      run: ['checks', 1],
      said: [['Running', 'npm test']],
      end: ['Passed', { outcome: 'pass', to: 'review', isBack: false, note: null }],
    },
    ['Checks Passed', 'Running npm test'],
  ],
  ['a run at work', { run: ['build', 1], said: [['Read it']] }, ['Build Working', 'Read it']],
])('has a name and the gist of %s', (_, tale, [name, gist]) => {
  expect(show(name, tale).textContent).toContain(gist);
});

it('has no gist of a run that only began and ended', () => {
  const end = { outcome: 'ok', to: 'checks', isBack: false, note: null };
  const header = show('Build Done', { run: ['build', 1], end: ['Done', end] });
  expect(header.textContent).toMatch(/^Build\s+Done\s*\d\d:31 – \d\d:32$/);
  expect(header.getAttribute('aria-describedby')).not.toContain(' ');
});

it('marks a failure that leads on, without a way back', () => {
  const end = { outcome: 'fail', to: 'review', isBack: false, note: null };
  const header = show('Checks Failed', { run: ['checks', 1], end: ['Failed', end] });
  expect(within(header).getByText('Failed').className).toContain('bad');
});

it.each<[Partial<StepRunProps['job']>, string, RegExp]>([
  [{}, 'Build round 3 Working', /:31 – now$/],
  [
    { status: 'waiting', waitingOn: { kind: 'question', ask: 'All rows?' } },
    'Build round 3 Question',
    /:31 – now$/,
  ],
  [{ status: 'paused' }, 'Build round 3 Paused', /:31 – now$/],
  [{ status: 'stopped' }, 'Build round 3 Stopped', /:31 – \d\d:38$/],
  [{ status: 'failed' }, 'Build round 3 Failed', /:31 – \d\d:38$/],
])('goes as its job goes until it ends: %o', (job, name, time) => {
  const header = show(name, WORKING_RUN, { job: jobOf(job) });
  expect(header.textContent).toMatch(time);
});

it('has one time when it took less than a minute', () => {
  const at = '2026-01-05T12:31:20.000Z';
  const [run] = partsOf(activityOf([SPEC_RUN]).map((line) => ({ ...line, at })));
  const header = show('Spec Done', SPEC_RUN, { run: run as StepRunProps['run'] });
  expect(header.textContent).toMatch(/IP address \d\d:31$/);
});

it('is described by the note and the time, which are no part of its name', () => {
  const header = show('Spec Done', SPEC_RUN);
  const ids = header.getAttribute('aria-describedby')?.split(' ') ?? [];
  const described = ids.map((id) => document.getElementById(id)?.textContent.trim());
  expect(described).toEqual([
    'Counts per account and per IP address',
    expect.stringMatching(/:31 – \d\d:34$/),
  ]);
});

it('opens to its lines, newest first, with all that the run had to say', () => {
  const onOpenChange = vi.fn();
  const header = show('Review Changes requested Back to Build', SENT_BACK_RUN, {
    isOpen: true,
    onOpenChange,
  });
  expect(header.getAttribute('aria-expanded')).toBe('true');
  const lines = screen.getAllByRole('listitem').map(({ textContent }) => textContent.slice(5));
  expect(lines).toEqual([
    'Changes requested: The limiter also counts successful logins ',
    'Read src/auth/limiter.ts',
    'Read the diff ',
    'Started ',
  ]);
  fireEvent.click(header);
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});
