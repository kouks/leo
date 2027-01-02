import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Activity } from '@leo/core/activity';
import type { JobDetail, JobSummary } from '@leo/core/api';
import { must } from '@leo/core/assert';

import { itemOf, PLAN } from '@/data/askFixture';
import { LIMITER } from '@/data/changesFixture';
import { CONTROLS } from '@/data/controlsFixture';
import { detailOf, fixtureStore, jobOf, messageOf } from '@/data/leoFixture';
import { type Answers, stubLeo } from '@/data/leoServerFixture';
import type { LeoState } from '@/data/leoState';
import { createLeoStore, type LeoStore } from '@/data/leoStore';
import { LOGIN, LOGIN_UNREAD } from '@/data/loginFixture';
import { THEME_ASK, THEME_DIFF, THEME_WAITING } from '@/data/themeFixture';
import { LeoContext } from '@/data/useLeo';

import { Job } from './Job';

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-01-07T12:40:00.000Z') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const inLeo = (store: LeoStore) =>
  render(
    <LeoContext value={store}>
      <Job id="14" />
    </LeoContext>,
  );
const open = (detail: LeoState['details'][string]) =>
  inLeo(fixtureStore({ details: { '14': detail } }));
/** What the header says, without its buttons. */
const header = () =>
  screen
    .getByRole('heading', { level: 1 })
    .parentElement?.textContent.replace(/(Pause|Resume)Stop$/, '');
const activity = () => within(screen.getByRole('list', { name: 'Activity' }));
const run = (name: string) => activity().getByRole('button', { name });
const isOpen = (name: string) => run(name).ariaExpanded === 'true';
/** The line of a run that has this. */
const lineWith = (text: string) => screen.getByText(text, { selector: 'ol ol *' }).closest('li');
/** The steps, each with all that its card says. */
const cards = () => within(screen.getByRole('group', { name: 'Steps' })).getAllByRole('listitem');

describe('the header', () => {
  it.each<[Partial<JobSummary>, string]>([
    [{}, 'Working'],
    [{ status: 'paused' }, 'Paused'],
    [{ status: 'stopped' }, 'Stopped'],
    [{ status: 'done' }, 'Done'],
    [{ status: 'failed' }, 'Failed'],
    [{ status: 'waiting', waitingOn: { kind: 'question', ask: 'All rows?' } }, 'Question'],
    [{ status: 'waiting', waitingOn: { kind: 'plan', ask: 'This order?' } }, 'Plan'],
  ])('says how the job is doing: %o', (summary, status) => {
    open(detailOf({ summary: jobOf(summary) }));
    expect(header()).toBe(`CSV export${status}14 · LIN-482 · acme/web`);
  });

  it('has the round once the job was sent back', () => {
    open(detailOf({ summary: jobOf({ round: 2 }) }));
    expect(header()).toContain('14 · LIN-482 · acme/web · round 2 of 3');
  });

  it('leaves out what the job was not given', () => {
    open(detailOf({ summary: jobOf({ source: null }), inputs: [] }));
    expect(header()).toBe('CSV exportWorking14');
    expect(screen.queryByRole('heading', { name: 'Inputs' })).toBeNull();
  });

  it('has the repository once when the job is about it', () => {
    const source = { type: 'github.repository', ref: 'acme/web', title: 'acme/web' };
    open(detailOf({ summary: jobOf({ source }), inputs: [source] }));
    expect(header()).toBe('CSV exportWorking14 · acme/web');
  });
});

it('steers the job as far as the server lets it', async () => {
  const control = vi.fn(() => Promise.resolve(null));
  const detail = detailOf({ controls: CONTROLS.paused });
  inLeo({ ...fixtureStore({ details: { '14': detail } }), control });
  const box = screen.getByRole('textbox', { name: 'Message Build' });
  fireEvent.change(box, { target: { value: 'Smaller' } });
  await act(() => Promise.resolve(fireEvent.click(screen.getByRole('button', { name: 'Send' }))));
  fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
  expect(control.mock.calls).toEqual([
    ['14', 'message', { text: 'Smaller' }],
    ['14', 'resume', undefined],
  ]);
});

const ofLogin = () =>
  detailOf({ activity: LOGIN, unread: LOGIN_UNREAD, summary: jobOf({ currentStep: 'review' }) });
const nameOf = ({ textContent }: HTMLElement) => /Spec|Build|Checks|Review/.exec(textContent)?.[0];

it('has a card per step, with where the job is and how often each step ran', () => {
  open(ofLogin());
  expect(cards()).toHaveLength(8);
  expect(cards().flatMap((card) => (card.ariaCurrent ? nameOf(card) : []))).toEqual(['Review']);
  const twice = cards().filter(({ textContent }) => textContent.includes('2×'));
  expect(twice.map(nameOf)).toEqual(['Build', 'Checks']);
});

it('lights the card of the run that the pointer is on, and the runs of the card', () => {
  open(ofLogin());
  const lit = () => [...document.querySelectorAll<HTMLElement>('[class*=lit]')].map(nameOf);
  fireEvent.pointerEnter(run('Spec Done'));
  expect(lit()).toEqual(['Spec']);
  fireEvent.pointerEnter(run('Build round 2 Done'));
  fireEvent.blur(run('Spec Done'));
  expect(lit()).toEqual(['Build']);
  fireEvent.pointerLeave(run('Build round 2 Done'));
  expect(lit()).toEqual([]);
  fireEvent.pointerEnter(screen.getByRole('button', { name: /^agent Build/ }));
  expect(lit()).toEqual(['Build', 'Build']);
});

it('has the run at work open, with what its agent has not read, until a card is pressed', () => {
  open(ofLogin());
  expect([isOpen('Review Working'), isOpen('Spec Done')]).toEqual([true, false]);
  activity().getByText('· not read yet');
  fireEvent.click(screen.getByRole('button', { name: /^agent Build/ }));
  const opened = activity().getAllByRole('button', { expanded: true });
  expect(opened).toEqual([run('Build round 2 Done'), run('Build round 1 Done')]);
  expect(document.activeElement).toBe(opened[0]);
});

describe('what the owner approves', () => {
  const panel = () => within(screen.getByRole('region', { name: 'Needs you' }));
  const parts = () => panel().queryAllByRole('term');
  const summary = jobOf({ status: 'waiting', currentStep: 'your_review', commit: 'f00d' });
  const item = { ...itemOf(THEME_ASK), step: 'your_review' };
  const ask = (detail: Partial<JobDetail>) => {
    const diff = { jobId: '14', changes: THEME_DIFF };
    const details = { '14': detailOf({ summary, item, ...detail }) };
    inLeo(fixtureStore({ diff, details }));
  };

  it('is there with the question: the spec, all that was changed, and the checks', () => {
    ask({ activity: THEME_WAITING });
    expect(parts().map(({ textContent }) => textContent)).toEqual(['Spec', 'Changes', 'Checks']);
    panel().getByText('Theme picker in Settings');
    panel().getByRole('button', { name: /src\/settings\/theme.tsx/ });
    panel().getByText('212 tests, lint and types passed');
  });

  it('has how the last checks went, and not the ones before', () => {
    ask({ activity: LOGIN });
    panel().getByText('212 tests, lint and types passed');
  });

  it('is the spec alone when they wanted to see that first', () => {
    ask({ activity: LOGIN.slice(-4), item: { ...itemOf(PLAN), step: 'spec' } });
    expect(parts().map(({ textContent }) => textContent)).toEqual(['Spec']);
    panel().getByText('Sliding window, stored in Redis');
  });

  it('is not there when an agent asks something', () => {
    ask({ activity: THEME_WAITING, item: itemOf() });
    expect(parts()).toEqual([]);
  });
});

it('lists what the job was given beside it', () => {
  open(detailOf());
  const aside = within(screen.getByRole('complementary', { name: 'About the job' }));
  const facts = aside.getAllByRole('definition').map(({ textContent }) => textContent);
  expect(facts).toEqual(['Implement a feature', expect.stringMatching(/^5 Jan, \d\d:31$/)]);
  const inputs = aside.getAllByRole('listitem').map(({ textContent }) => textContent);
  expect(inputs).toEqual(['Linear: LIN-482 CSV export', 'GitHub: acme/web']);
});

it('says what its agents have used, once they have', () => {
  open(detailOf({ summary: jobOf({ tokens: 184_321 }) }));
  expect(screen.getByText('Usage').nextSibling?.textContent).toBe('184k tokens');
});

it('shows no mark for an input without a page', () => {
  const inputs = [{ type: 'github.repository', ref: '/home/me/jot', title: 'jot' }];
  open(detailOf({ inputs }));
  const aside = within(screen.getByRole('complementary', { name: 'About the job' }));
  expect(aside.getByRole('listitem').textContent).toBe('/home/me/jot jot');
});

const GIVEN = ['https://linear.app/acme/issue/LIN-482', 'https://github.com/acme/web'];

it('links whatever has a page', () => {
  open(detailOf());
  const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
  expect(links).toEqual(['/', ...GIVEN, '/templates/implement-feature', ...GIVEN]);
});

it('has no links to inputs from a log without their addresses', () => {
  const source = { type: 'linear.ticket', ref: 'LIN-482', title: 'CSV export' };
  open(detailOf({ summary: jobOf({ source }), inputs: [source] }));
  expect(header()).toBe('CSV exportWorking14 · LIN-482');
  expect(screen.queryByRole('link', { name: /LIN-482/ })).toBeNull();
});

it('says when there is no such job, with a way home', () => {
  open('missing');
  screen.getByRole('heading', { name: 'Job not found' });
  screen.getByRole('link', { name: 'Go to Jobs' });
});

/** An open page that follows its job. `say` is the next thing that the job does. */
const follow = async (answers: Answers = {}) => {
  const leo = stubLeo({
    ...answers,
    '/api/templates': [],
    '/api/jobs': [jobOf()],
    '/api/jobs/14': detailOf(),
  });
  const store = createLeoStore();
  inLeo(store);
  screen.getByRole('heading', { name: 'Job 14' });
  const disconnect = store.connect();
  await act(async () => {
    leo.open();
    await vi.advanceTimersByTimeAsync(0);
  });
  let seq = 10;
  const say = (line: Omit<Activity, 'seq' | 'at'>, currentStep = 'build') => {
    seq += 1;
    const activity = { seq, at: '2026-01-07T12:40:00.000Z', ...line };
    act(() => {
      leo.send(messageOf({ currentStep, seq }, { activity }));
    });
  };
  return { say, leo, disconnect };
};

const BUILD = { step: 'build', round: 1 };
const BUILT = { outcome: 'ok', to: 'checks', isBack: false, note: null };

it('follows the job while it is open, and only what is new moves in', async () => {
  const { say, disconnect } = await follow();
  const before = lineWith('src/export/csv.ts');
  say({ text: 'Read', code: 'src/table.ts', run: BUILD });
  expect(lineWith('src/table.ts')?.className).toContain('newLine');
  expect(lineWith('src/export/csv.ts')).toBe(before);
  expect(before?.className).not.toContain('newLine');

  say({ text: 'Done', run: BUILD, end: BUILT }, 'checks');
  say({ text: 'Started', run: { step: 'checks', round: 1 } }, 'checks');
  expect(run('Checks Working').closest('li')?.className).toContain('newItem');
  // Its first line comes with it, and does not move again.
  expect(screen.getAllByText('Started')[0]?.closest('li')?.className).not.toContain('newLine');
  expect(run('Build Done').closest('li')?.className).not.toContain('newItem');
  disconnect();
});

it('opens the run at work and shuts it at its end, unless the owner did either', async () => {
  const { say, disconnect } = await follow();
  fireEvent.click(run('Spec Done'));
  expect([isOpen('Build Working'), isOpen('Spec Done')]).toEqual([true, true]);
  say({ text: 'Done', run: BUILD, end: BUILT }, 'checks');
  say({ text: 'Started', run: { step: 'checks', round: 1 } }, 'checks');
  const all = () => ['Checks Working', 'Build Done', 'Spec Done'].map(isOpen);
  expect(all()).toEqual([true, false, true]);

  fireEvent.click(run('Checks Working'));
  say({ text: 'Running', code: 'npm test', run: { step: 'checks', round: 1 } }, 'checks');
  expect(all()).toEqual([false, false, true]);
  disconnect();
});

it('keeps what the owner is writing when the agent ends, for the next one', async () => {
  const { say, disconnect } = await follow();
  const box = (to: string) => screen.queryByRole<HTMLTextAreaElement>('textbox', { name: to });
  const message = must(box('Message Build'), 'The agent at work can be told');
  fireEvent.change(message, { target: { value: 'Keep it small' } });
  say({ text: 'Done', run: BUILD, end: BUILT }, 'review');
  expect(box('Message Build')).toBeNull();
  say({ text: 'Started', run: { step: 'review', round: 1 } }, 'review');
  expect(box('Message Review')?.value).toBe('Keep it small');
  disconnect();
});

it('loads what a run changed when it first opens, and only that run', async () => {
  const diff = { files: [LIMITER], isCut: false };
  const changes = { files: 1, added: 3, removed: 1 };
  const { say, leo, disconnect } = await follow({ '/api/jobs/14/diff?run=11': diff });
  const asked = () => leo.asked.filter((path) => path.includes('diff'));
  say({ text: 'Done', run: BUILD, end: { ...BUILT, changes } }, 'checks');
  expect(asked()).toEqual([]);

  fireEvent.click(run('Build Done'));
  await act(() => vi.advanceTimersByTimeAsync(0));
  activity().getByRole('button', { name: /src\/auth\/limiter.ts/ });
  fireEvent.click(run('Build Done'));
  fireEvent.click(run('Build Done'));
  expect(asked()).toEqual(['/api/jobs/14/diff?run=11']);
  disconnect();
});
