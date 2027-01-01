import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ChangeCount } from '@leo/core/executor';

import {
  activityOf,
  FAILED_RUN,
  on,
  SENT_BACK_RUN,
  SPEC_RUN,
  WORKING_RUN,
} from '@/data/activityFixture';
import { PASSED } from '@/data/changesFixture';
import { CONTROLS, IN_SCRIPT } from '@/data/controlsFixture';
import { fixtureStore, jobOf, TEMPLATE } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { partsOf } from '../activityParts';
import { StepRun, type StepRunProps } from './StepRun';

type Tale = Parameters<typeof activityOf>[0][number];

const view = (tale: Tale, props: Partial<StepRunProps> = {}) => {
  const [run] = partsOf(activityOf([tale]));
  if (run === undefined || !('lines' in run)) throw new Error('This is no run');
  const more = { steps: TEMPLATE.steps, job: jobOf(), seen: Infinity, isOpen: false };
  return (
    <LeoContext value={fixtureStore()}>
      <StepRun run={run} {...more} onOpenChange={vi.fn()} {...props} />
    </LeoContext>
  );
};
/** Shows the run that this tells of, and returns its header, which has to have that name. */
const show = (name: string, tale: Tale, props: Partial<StepRunProps> = {}) => {
  render(view(tale, props));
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
  [
    'checks that passed',
    { run: ['checks', 1], end: ['Passed', { ...on('pass', 'review'), checks: PASSED }] },
    ['Checks Passed', '212 tests, lint and types passed'],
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

it('says how much a run changed in place of its note', () => {
  const end = { outcome: 'ok', to: 'checks', isBack: false, note: 'Added a limiter' };
  const built = (changes: ChangeCount): Tale => ({
    run: ['build', 1],
    end: ['Done', { ...end, changes }],
  });
  const gist = (tale: Tale) => show('Build Done', tale).textContent;
  expect(gist(built({ files: 3, added: 57, removed: 9 }))).toContain('3 files, +57 −9');
  cleanup();
  expect(gist(built({ files: 1, added: 0, removed: 0 }))).toMatch(/1 file\d\d:/);
});

it('says what its agent did last, not what the owner said', () => {
  const tale: Tale = { run: ['build', 1], said: [['Read the spec'], ['You: Keep it small']] };
  expect(show('Build Working', tale).textContent).toContain('Read the spec');
});

describe('what the run made', () => {
  const end = { outcome: 'ok', to: 'checks', isBack: false, note: null };
  const tale: Tale = { run: ['build', 1], end: ['Done', { ...end, checks: PASSED }] };
  const label = () => screen.queryByRole('heading', { name: 'Checks' });

  it('is there when it is open', () => {
    show('Build Done', tale, { isOpen: true });
    expect(label()).not.toBeNull();
  });

  it('waits until it opens, and stays while it shuts', () => {
    const { rerender, container } = render(view(tale));
    expect(container.querySelector('h2')).toBeNull();
    rerender(view(tale, { isOpen: true }));
    expect(label()).not.toBeNull();
    rerender(view(tale));
    expect(container.querySelector('h2')).not.toBeNull();
  });
});

describe('a message', () => {
  const box = () => screen.queryByRole('textbox', { name: 'Message Build' });
  const talk = (name: string, tale: Tale, controls = CONTROLS.running) =>
    show(name, tale, { message: { controls, text: '', onTextChange: vi.fn() }, isOpen: true });

  it('can be sent to the agent at work', () => {
    talk('Build round 3 Working', WORKING_RUN);
    expect(box()).not.toBeNull();
  });

  it('can not be sent when nobody hears it', () => {
    talk('Build round 3 Working', WORKING_RUN, IN_SCRIPT);
    expect(box()).toBeNull();
  });

  it('can not be sent to a run that is over', () => {
    const over = { outcome: 'ok', to: 'checks', isBack: false, note: null };
    talk('Build Done', { run: ['build', 1], end: ['Done', over] });
    expect(box()).toBeNull();
  });

  it('says that no agent has read it', () => {
    const tale: Tale = { run: ['build', 1], said: [['You: Smaller'], ['You: And fast']] };
    show('Build Working', tale, { isOpen: true, unread: [3] });
    const lines = screen.getAllByRole('listitem').map(({ textContent }) => textContent.slice(5));
    expect(lines).toEqual(['You: And fast · not read yet', 'You: Smaller ', 'Started ']);
  });
});

it('tells when the pointer or the keyboard is on it', () => {
  const onLight = vi.fn();
  const header = show('Spec Done', SPEC_RUN, { onLight });
  fireEvent.pointerEnter(header, { pointerType: 'mouse' });
  fireEvent.pointerLeave(header, { pointerType: 'mouse' });
  act(() => {
    header.focus();
  });
  act(() => {
    header.blur();
  });
  expect(onLight.mock.calls).toEqual([
    ['spec', true],
    ['spec', false],
    ['spec', true],
    ['spec', false],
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
