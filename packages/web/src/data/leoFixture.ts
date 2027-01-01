import type {
  JobDetail,
  JobInput,
  JobMessage,
  JobSummary,
  Spec,
  TemplateSummary,
} from '@leo/core/api';

import { activityOf, SPEC_RUN } from './activityFixture';
import { CONTROLS } from './controlsFixture';
import { EMPTY, type LeoState } from './leoState';
import type { LeoStore } from './leoStore';

/** What stories and tests share. */

export const TEMPLATE: TemplateSummary = {
  name: 'implement-feature',
  title: 'Implement a feature',
  steps: [
    { key: 'spec', name: 'Spec', type: 'agent', about: 'Opus' },
    { key: 'build', name: 'Build', type: 'agent', about: 'Sonnet' },
    { key: 'checks', name: 'Checks', type: 'script', about: 'Tests, lint, types' },
    { key: 'review', name: 'Review', type: 'agent', about: 'Opus' },
    { key: 'evaluate', name: 'Evaluate', type: 'gate', about: '6 rules, second opinion' },
    { key: 'your_review', name: 'Your review', type: 'human', about: 'Approve or send back' },
    { key: 'open_pr', name: 'Open PR', type: 'action', about: 'GitHub' },
    { key: 'watch_ci', name: 'Watch CI', type: 'script', about: 'GitHub' },
  ],
};

export const ticketOf = (ref: string, title = 'CSV export'): JobInput => ({
  type: 'linear.ticket',
  ref,
  title,
  url: `https://linear.app/acme/issue/${ref}`,
});

/** A job that is being built. */
export const jobOf = (changes: Partial<JobSummary> = {}): JobSummary => ({
  id: '14',
  name: 'CSV export',
  source: ticketOf('LIN-482'),
  template: { name: TEMPLATE.name, title: TEMPLATE.title },
  status: 'running',
  currentStep: 'build',
  commit: null,
  round: 1,
  maxRounds: 3,
  waitingOn: null,
  tokens: 0,
  startedAt: '2026-01-05T12:31:00.000Z',
  updatedAt: '2026-01-05T12:38:00.000Z',
  seq: 10,
  ...changes,
});

export const SPEC: Spec = [
  { kind: 'text', text: 'Export the current table view as CSV.' },
  { kind: 'heading', text: 'Done when' },
  {
    kind: 'points',
    points: ['`toCsv(rows)` streams large exports', 'Columns follow the visible order'],
  },
];

/** What its builder is at. */
const run = { step: 'build', round: 1 };

export const detailOf = (changes: Partial<JobDetail> = {}): JobDetail => ({
  summary: jobOf(),
  steps: TEMPLATE.steps,
  activity: [
    { seq: 10, at: '2026-01-05T12:38:00.000Z', text: 'Edited', code: 'src/export/csv.ts', run },
    { seq: 9, at: '2026-01-05T12:36:00.000Z', text: 'Started', run },
    ...activityOf([SPEC_RUN]),
  ],
  spec: null,
  item: null,
  controls: CONTROLS.running,
  checks: [],
  inputs: [
    ticketOf('LIN-482'),
    {
      type: 'github.repository',
      ref: 'acme/web',
      title: 'acme/web',
      url: 'https://github.com/acme/web',
    },
  ],
  ...changes,
});

export const messageOf = (
  job: Partial<JobSummary>,
  news: Partial<Omit<JobMessage, 'type' | 'job'>> = {},
): JobMessage => ({
  type: 'job',
  job: jobOf(job),
  activity: null,
  spec: null,
  checks: null,
  item: null,
  controls: CONTROLS.running,
  plan: null,
  ...news,
});

/** A store that never changes. */
export const fixtureStore = (state: Partial<LeoState> = {}): LeoStore => {
  const whole = { ...EMPTY, connection: 'live', ...state } as const;
  const stop = () => undefined;
  return {
    get: () => whole,
    subscribe: () => stop,
    watchJob: () => stop,
    openDiff: stop,
    openRunDiff: stop,
    openHistory: stop,
    loadOlder: stop,
    answer: () => Promise.resolve(null),
    control: () => Promise.resolve(null),
  };
};
