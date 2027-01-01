import type {
  JobDetail,
  JobInput,
  JobMessage,
  JobSummary,
  Spec,
  TemplateSummary,
} from '@leo/core/api';
import type { Ask, InboxItem } from '@leo/core/ask';

import { EMPTY, type LeoState } from './leoState';
import type { LeoStore } from './leoStore';

/** What stories and tests share. */

export const TEMPLATE: TemplateSummary = {
  name: 'implement-feature',
  title: 'Implement a feature',
  steps: [
    { key: 'spec', name: 'Spec', type: 'agent' },
    { key: 'build', name: 'Build', type: 'agent' },
    { key: 'checks', name: 'Checks', type: 'script' },
    { key: 'review', name: 'Review', type: 'agent' },
    { key: 'evaluate', name: 'Evaluate', type: 'gate' },
    { key: 'your_review', name: 'Your review', type: 'human' },
    { key: 'open_pr', name: 'Open PR', type: 'action' },
    { key: 'watch_ci', name: 'Watch CI', type: 'script' },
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

export const detailOf = (changes: Partial<JobDetail> = {}): JobDetail => ({
  summary: jobOf(),
  steps: TEMPLATE.steps,
  activity: [
    { seq: 10, at: '2026-01-05T12:38:00.000Z', text: 'Edited', code: 'src/export/csv.ts' },
    { seq: 9, at: '2026-01-05T12:36:00.000Z', text: 'Build, round 1' },
    { seq: 8, at: '2026-01-05T12:36:00.000Z', text: 'Spec done' },
  ],
  spec: null,
  item: null,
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
  ...news,
});

/** What `jobOf()` could ask. */
export const itemOf = (ask: Partial<Ask> = {}): InboxItem => ({
  id: '20',
  jobId: '14',
  step: 'build',
  raisedAt: '2026-01-05T12:38:00.000Z',
  ask: {
    kind: 'question',
    prompt: 'Should the export include archived rows?',
    reason: 'The ticket says “all rows”. Archived rows are hidden in the app today.',
    choices: [
      { id: 'active', label: 'Active rows only' },
      { id: 'all', label: 'Include archived' },
    ],
    takesText: true,
    ...ask,
  },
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
    openHistory: stop,
    loadOlder: stop,
  };
};
