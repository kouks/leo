import type { JobSummary } from '@leo/core/api';
import { describe, expect, it } from 'vitest';

import { jobOf, TEMPLATE } from '@/data/leoFixture';

import type { Known } from './properties';
import { ACTIVE, ALL, BUILT_IN, type Filters, type View } from './view';
import { groupsOf, jobsOf } from './viewJobs';

/** Two in the afternoon of the fifth. */
const NOW = new Date(2026, 0, 5, 14);
const at = (day: number, hour = 12) => new Date(2026, 0, day, hour).toISOString();

const PLAN = { name: 'plan-project', title: 'A plan' };
const KNOWN: Known = {
  templates: [
    TEMPLATE,
    {
      ...TEMPLATE,
      ...PLAN,
      steps: [
        { key: 'draft', name: 'Draft', type: 'agent' },
        { key: 'build', name: 'Write', type: 'agent' },
      ],
    },
  ],
  now: NOW.getTime(),
};

const ASK = { kind: 'question', ask: 'Which one?' } as const;

/** Each job by its id. What a test does not ask about is the same in all of them. */
const jobs = (changes: Readonly<Record<string, Partial<JobSummary>>>): readonly JobSummary[] =>
  Object.entries(changes).map(([id, change]) =>
    jobOf({ id, startedAt: at(5), updatedAt: at(5), ...change }),
  );

const idsOf = (shown: readonly JobSummary[]) => shown.map(({ id }) => id);

const EVERYTHING: View = { ...ALL, finished: 'all' };

describe('the filters', () => {
  const source = (type: string, url?: string) => ({
    source: { type, ref: 'x', title: 'x', ...(url !== undefined && { url }) },
  });
  const ofTemplate = (template: JobSummary['template']) => ({ template });

  it.each<[Filters, string[], Readonly<Record<string, Partial<JobSummary>>>]>([
    [{ needs: ['you'] }, ['a'], { a: { waitingOn: ASK }, b: {} }],
    [{ status: ['failed'] }, ['b'], { a: {}, b: { status: 'failed' }, c: { status: 'done' } }],
    [{ template: [PLAN.name] }, ['b'], { a: {}, b: ofTemplate(PLAN) }],
    [{ step: ['spec'] }, ['a'], { a: { currentStep: 'spec' }, b: {}, c: { currentStep: null } }],
    [
      { source: ['linear'] },
      ['a'],
      {
        a: source('linear.ticket', 'https://linear.app/x'),
        b: source('notion.page', 'https://notion.so/x'),
        c: source('linear.ticket'),
        d: { source: null },
      },
    ],
    [
      { source: ['task'] },
      ['b'],
      { a: source('linear.ticket', 'https://linear.app/x'), b: source('linear.ticket') },
    ],
    [{ repository: ['acme/api'] }, ['b'], { a: {}, b: { repository: 'acme/api' } }],
    [{ rounds: ['2'] }, ['b', 'c'], { a: { round: 1 }, b: { round: 2 }, c: { round: 3 } }],
    [{ rounds: ['limit'] }, ['c'], { a: { round: 1 }, b: { round: 2 }, c: { round: 3 } }],
    [
      { started: ['today'] },
      ['a'],
      { a: { startedAt: at(5, 0) }, b: { startedAt: at(4, 23) }, c: { startedAt: at(1) } },
    ],
    [
      { started: ['7d'] },
      ['a', 'b'],
      { a: {}, b: { startedAt: at(-2, 15) }, c: { startedAt: at(-2, 13) } },
    ],
    [
      { changed: ['30d'] },
      ['a', 'b'],
      { a: {}, b: { updatedAt: at(-25, 15) }, c: { updatedAt: at(-25, 13) } },
    ],
    [
      { usage: ['100k'] },
      ['b', 'c'],
      { a: { tokens: 100_000 }, b: { tokens: 100_001 }, c: { tokens: 2_000_000 } },
    ],
    [{ usage: ['1m'] }, ['b'], { a: { tokens: 1_000_000 }, b: { tokens: 1_000_001 } }],
  ])('%j lets through %j', (filters, expected, changes) => {
    expect(idsOf(jobsOf({ ...EVERYTHING, filters }, jobs(changes), KNOWN))).toEqual(expected);
  });

  it('wants one of the values of each property', () => {
    const all = jobs({
      a: { status: 'done', round: 2 },
      b: { status: 'failed', round: 2 },
      c: { status: 'failed', round: 1 },
      d: { status: 'stopped', round: 2 },
    });
    const filters = { status: ['done', 'failed'], rounds: ['2'], step: [] };
    expect(idsOf(jobsOf({ ...EVERYTHING, filters }, all, KNOWN))).toEqual(['a', 'b']);
  });
});

it('shows as many finished jobs as the view says', () => {
  const all = jobs({
    running: { updatedAt: at(-20) },
    today: { status: 'done' },
    thisWeek: { status: 'failed', updatedAt: at(-2, 15) },
    before: { status: 'stopped', updatedAt: at(-2, 13) },
  });
  const shown = (finished: View['finished']) => idsOf(jobsOf({ ...ALL, finished }, all, KNOWN));
  expect(shown('hide')).toEqual(['running']);
  expect(shown('7d')).toEqual(['running', 'today', 'thisWeek']);
  expect(shown('all')).toEqual(['running', 'today', 'thisWeek', 'before']);
});

it.each<[View['order'], string[]]>([
  ['changed', ['b', 'c', 'a']],
  ['started', ['c', 'a', 'b']],
  ['name', ['a', 'b', 'c']],
])('orders them by %s', (order, expected) => {
  const all = jobs({
    c: { name: 'Email digest', seq: 20, startedAt: at(5, 11) },
    b: { name: 'Dark mode', seq: 30, startedAt: at(5, 9) },
    a: { name: 'csv export', seq: 10, startedAt: at(5, 10) },
  });
  expect(idsOf(jobsOf({ ...ALL, order }, all, KNOWN))).toEqual(expected);
});

describe('the groups', () => {
  const grouped = (
    group: View['group'],
    changes: Readonly<Record<string, Partial<JobSummary>>>,
    view: View = EVERYTHING,
  ) =>
    groupsOf({ ...view, group }, jobs(changes), KNOWN).map(({ title, jobs: own }) => [
      title,
      ...idsOf(own),
    ]);

  it('are the templates by title', () => {
    const { name, title } = TEMPLATE;
    const plan = { template: PLAN };
    expect(
      grouped('template', { a: { template: { name, title }, seq: 1 }, b: plan, c: {} }),
    ).toEqual([
      ['A plan', 'b'],
      ['Implement a feature', 'c', 'a'],
    ]);
  });

  it('are the statuses, those that need the owner first', () => {
    const statuses = ['done', 'stopped', 'failed', 'paused', 'running', 'waiting'] as const;
    const all = Object.fromEntries(statuses.map((status) => [status, { status }]));
    expect(grouped('status', all)).toEqual([
      ['Waiting for you', 'waiting'],
      ['Working', 'running'],
      ['Paused', 'paused'],
      ['Failed', 'failed'],
      ['Stopped', 'stopped'],
      ['Done', 'done'],
    ]);
  });

  it('are the steps as their template has them', () => {
    const atStep = (currentStep: string | null) => ({ currentStep });
    const all = { a: atStep(null), b: atStep('gone'), c: atStep('draft'), d: atStep('build') };
    expect(grouped('step', { ...all, e: atStep('spec') })).toEqual([
      ['Spec', 'e'],
      ['Build', 'd'],
      ['Draft', 'c'],
      ['gone', 'b'],
      ['No step', 'a'],
    ]);
  });

  it('are the repositories by name', () => {
    const inside = (repository: string | null) => ({ repository });
    const all = { a: inside(null), b: inside('acme/web'), c: inside('acme/api') };
    expect(grouped('repository', all)).toEqual([
      ['acme/api', 'c'],
      ['acme/web', 'b'],
      ['No repository', 'a'],
    ]);
  });

  it('are all the jobs in one, or none', () => {
    expect(grouped('none', { a: {}, b: {} })).toEqual([[null, 'a', 'b']]);
    expect(grouped('none', {})).toEqual([]);
  });

  it('have only jobs that the view shows', () => {
    const all = { a: { status: 'done' }, b: {} } as const;
    expect(grouped('status', all, ACTIVE)).toEqual([['Working', 'b']]);
    expect(grouped('status', { a: all.a }, ACTIVE)).toEqual([]);
  });
});

it('has four views of Leo’s own', () => {
  const all = jobs({
    done: { status: 'done' },
    old: { status: 'done', updatedAt: at(-20) },
    paused: { status: 'paused' },
    asks: { status: 'waiting', waitingOn: ASK },
    works: {},
  });
  const shown = BUILT_IN.map(({ name, view }) => [
    name,
    view.group,
    idsOf(jobsOf(view, all, KNOWN)),
  ]);
  expect(shown).toEqual([
    ['Active', 'template', ['paused', 'asks', 'works']],
    ['Needs you', 'none', ['asks']],
    ['Finished', 'none', ['done', 'old']],
    ['All', 'template', ['done', 'paused', 'asks', 'works']],
  ]);
});
