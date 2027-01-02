import { describe, expect, it } from 'vitest';

import { jobOf, TEMPLATE, ticketOf } from '@/data/leoFixture';

import { ACTIVE, ALL } from './view';
import { propertiesOf, quickChoices, withFilter, withQuick } from './viewChoices';
import { jobsOf } from './viewJobs';

const NOW = new Date(2026, 0, 5, 14);
const KNOWN = { templates: [TEMPLATE], now: NOW.getTime() };
const TODAY = { startedAt: NOW.toISOString(), updatedAt: NOW.toISOString() };
const LONG_AGO = new Date(2025, 0, 5).toISOString();

const JOBS = [
  jobOf({ ...TODAY, id: '1', currentStep: 'review', round: 2 }),
  jobOf({ ...TODAY, id: '2', repository: 'acme/api' }),
  jobOf({
    ...TODAY,
    id: '3',
    status: 'waiting',
    waitingOn: { kind: 'plan', ask: 'Is this right?' },
  }),
  jobOf({ ...TODAY, id: '4', status: 'failed', round: 3, tokens: 200_000 }),
  jobOf({ ...TODAY, id: '5', status: 'done', repository: 'acme/api', updatedAt: LONG_AGO }),
];

const counted = (view = ALL) =>
  Object.fromEntries(
    propertiesOf(view, JOBS, KNOWN).map(({ name, choices }) => [
      name,
      choices.map(({ label, count }) => `${label} ${count}`),
    ]),
  );

describe('the choices', () => {
  it('are the values that some job has, in order, with how many would show', () => {
    expect(counted({ ...ALL, finished: 'all' })).toEqual({
      'Needs you': ['Yes 1'],
      Status: ['Waiting for you 1', 'Working 2', 'Failed 1', 'Done 1'],
      Template: ['Implement a feature 5'],
      Step: ['Build 4', 'Review 1'],
      Source: ['Linear 5'],
      Repository: ['acme/api 2', 'acme/web 3'],
      Rounds: ['2 or more 2', 'At the limit 1'],
      Started: ['Today 5', 'Last 7 days 5', 'Last 30 days 5'],
      Changed: ['Today 4', 'Last 7 days 4', 'Last 30 days 4'],
      Usage: ['Over 100k tokens 1'],
    });
  });

  it('count the jobs that the filters of the other properties leave', () => {
    const view = withFilter({ ...ALL, finished: 'all' }, 'repository', ['acme/web']);
    const { Status, Repository } = counted(view);
    expect(Status).toEqual(['Waiting for you 1', 'Working 1', 'Failed 1', 'Done 0']);
    expect(Repository).toEqual(['acme/api 2', 'acme/web 3']);
  });

  it('count no finished job that the view would not show', () => {
    expect(counted(ALL)['Repository']).toEqual(['acme/api 1', 'acme/web 3']);
    expect(counted(ACTIVE)['Repository']).toEqual(['acme/api 1', 'acme/web 2']);
    expect(counted(ACTIVE)['Status']).toEqual([
      'Waiting for you 1',
      'Working 2',
      'Paused 0',
      'Failed 1',
      'Done 1',
    ]);
  });

  it('keep a chosen value that no job has', () => {
    const view = withFilter(withFilter(ALL, 'source', ['notion']), 'usage', ['1m']);
    const chosen = propertiesOf(view, JOBS, KNOWN).filter((each) => each.chosen.length > 0);
    expect(chosen).toMatchObject([
      { id: 'source', chosen: ['notion'], choices: [{ label: 'Linear' }, { label: 'Notion' }] },
      { id: 'usage', chosen: ['1m'], choices: [{ id: '100k' }, { id: '1m', count: 0 }] },
    ]);
  });

  it('leave out a property that no job has a value for', () => {
    expect(propertiesOf(ALL, [], KNOWN)).toEqual([]);
    const task = jobOf({ source: { ...ticketOf('task'), url: '' } });
    const [source] = propertiesOf(ALL, [task], KNOWN).filter(({ id }) => id === 'source');
    expect(source?.choices).toEqual([{ id: 'task', label: 'Task', count: 1 }]);
  });
});

describe('a filter', () => {
  it('replaces the one on the same property, and keeps the others', () => {
    const view = withFilter(withFilter(ACTIVE, 'step', ['spec']), 'step', ['build']);
    expect(view).toEqual({ ...ACTIVE, filters: { ...ACTIVE.filters, step: ['build'] } });
  });

  it('on a finished status shows those jobs, where the view hid them', () => {
    expect(withFilter(ACTIVE, 'status', ['paused', 'done']).finished).toBe('all');
    expect(withFilter(ACTIVE, 'status', ['paused']).finished).toBe('hide');
    expect(withFilter(ACTIVE, 'step', ['done']).finished).toBe('hide');
    expect(withFilter(ALL, 'status', ['done']).finished).toBe('7d');
  });
});

it('has quick filters, each with how many jobs it would show', () => {
  const quick = quickChoices(ACTIVE, JOBS, KNOWN);
  expect(quick.map(({ label, count }) => [label, count])).toEqual([
    ['Needs you', 1],
    ['Sent back', 1],
    ['Failed or stopped', 1],
    ['Changed today', 3],
  ]);
  for (const { id, count } of quick) {
    expect(jobsOf(withQuick(ACTIVE, id), JOBS, KNOWN)).toHaveLength(count);
  }
});
