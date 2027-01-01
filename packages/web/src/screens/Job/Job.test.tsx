import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Activity } from '@leo/core/activity';
import type { JobSummary } from '@leo/core/api';

import { FAILED, LIMITER } from '@/data/changesFixture';
import { CONTROLS } from '@/data/controlsFixture';
import { detailOf, fixtureStore, jobOf, messageOf, SPEC } from '@/data/leoFixture';
import { type Answers, stubLeo } from '@/data/leoServerFixture';
import type { LeoState } from '@/data/leoState';
import { createLeoStore, type LeoStore } from '@/data/leoStore';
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
const run = (name: string) => within(screen.getByRole('tabpanel')).getByRole('button', { name });
const isOpen = (name: string) => run(name).ariaExpanded === 'true';
/** The line of a run that has this. */
const lineWith = (text: string) => screen.getByText(text, { selector: 'ol ol *' }).closest('li');
const choose = (name: string) => {
  fireEvent.click(screen.getByRole('tab', { name }));
  return screen.getByRole('tabpanel', { name }).textContent;
};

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

  it('goes back to the dashboard', () => {
    open(detailOf());
    expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/');
  });
});

it('steers the job as far as the server lets it', async () => {
  const control = vi.fn(() => Promise.resolve(null));
  const detail = detailOf({ controls: CONTROLS.paused });
  inLeo({ ...fixtureStore({ details: { '14': detail } }), control });
  const aside = screen.getByRole('textbox', { name: 'Message the agent' });
  fireEvent.change(aside, { target: { value: 'Smaller' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await Promise.resolve();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
  expect(control.mock.calls).toEqual([
    ['14', 'message', { text: 'Smaller' }],
    ['14', 'resume', undefined],
  ]);
});

it('marks the step the job is in', () => {
  open(detailOf());
  const current = screen.getAllByRole('listitem').filter((item) => item.ariaCurrent === 'step');
  expect(current.map(({ textContent }) => textContent)).toEqual(['Build, working']);
});

it('has the activity open, and in it the run that is at work', () => {
  open(detailOf());
  expect(isOpen('Build Working')).toBe(true);
  expect(isOpen('Spec Done')).toBe(false);
});

it('shows the spec, and says what is not there yet', () => {
  open(detailOf({ spec: SPEC }));
  expect(choose('Spec')).toContain('Export the current table view as CSV.');
  const spec = within(screen.getByRole('tabpanel', { name: 'Spec' }));
  expect(spec.getByRole('heading', { level: 3 }).textContent).toBe('Done when');
  const [first, ...others] = spec.getAllByRole('listitem');
  expect(first?.textContent).toBe('toCsv(rows) streams large exports');
  expect(first?.querySelector('code')?.textContent).toBe('toCsv(rows)');
  expect(others).toHaveLength(1);
  expect(choose('Diff')).toBe('No changes yet');
  expect(choose('Checks')).toBe('Not run yet');
});

it('says when there is no spec yet', () => {
  open(detailOf());
  expect(choose('Spec')).toBe('Not written yet');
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

const TICKET = 'https://linear.app/acme/issue/LIN-482';

it('links whatever has a page', () => {
  open(detailOf());
  const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
  const repository = 'https://github.com/acme/web';
  const template = '/templates/implement-feature';
  expect(links).toEqual(['/', TICKET, repository, template, TICKET, repository]);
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
  screen.getByRole('link', { name: 'Go to the dashboard' });
});

/** An open page that follows its job. `say` is the next thing that the job does. */
const follow = async () => {
  const leo = stubLeo({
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
      leo.send(messageOf({ currentStep, seq }, { activity, spec: SPEC }));
    });
  };
  return { say, disconnect };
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
  expect(choose('Spec')).toContain('Export the current table view as CSV.');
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
  // Another tab in between changes nothing.
  choose('Spec');
  choose('Activity');
  expect(all()).toEqual([false, false, true]);
  disconnect();
});

it('shows the changes and the checks, and the next ones as they come', async () => {
  const diffOf = (path: string) => ({ files: [{ ...LIMITER, path }], isCut: false });
  const answers: Answers = {
    '/api/templates': [],
    '/api/jobs': [],
    '/api/jobs/14': detailOf({ summary: jobOf({ commit: 'one' }), checks: FAILED }),
    '/api/jobs/14/diff': diffOf('one.ts'),
  };
  const leo = stubLeo(answers);
  const store = createLeoStore();
  inLeo(store);
  const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
  const disconnect = store.connect();
  act(leo.open);
  await settle();
  expect(choose('Checks')).toContain('1 of 212 failed');
  choose('Diff');
  await settle();
  const files = () => screen.getByRole('list', { name: 'Changed files' }).textContent;
  expect(files()).toContain('one.ts');

  answers['/api/jobs/14/diff'] = diffOf('two.ts');
  act(() => {
    leo.send(messageOf({ commit: 'one', seq: 11 }));
  });
  await settle();
  expect(files()).toContain('one.ts');
  act(() => {
    leo.send(messageOf({ commit: 'two', seq: 12 }, { checks: FAILED.slice(1) }));
  });
  await settle();
  expect(files()).toContain('two.ts');
  expect(choose('Checks')).toBe('Lint Passed');
  disconnect();
});
