import type { SavedView } from '@leo/core/api';

import { jobOf, ticketOf } from './leoFixture';

/** The jobs that the Jobs screen's stories and tests have. */

export const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();
const daysAgo = (days: number) => minutesAgo(days * 24 * 60);

export const QUESTION = jobOf({
  status: 'waiting',
  currentStep: 'spec',
  waitingOn: { kind: 'question', ask: 'Include archived rows?' },
  updatedAt: minutesAgo(2),
  seq: 30,
});

export const WORKING = [
  jobOf({
    id: '12',
    name: 'Login rate limit',
    source: ticketOf('LIN-471'),
    round: 2,
    tokens: 412_000,
    updatedAt: minutesAgo(0),
    seq: 40,
  }),
  jobOf({
    id: '8',
    name: 'Password reset',
    source: ticketOf('LIN-463'),
    status: 'paused',
    updatedAt: minutesAgo(130),
    seq: 15,
  }),
];

export const ACTIVE_JOBS = [
  ...WORKING,
  QUESTION,
  jobOf({
    id: '11',
    name: 'Dark mode settings',
    source: ticketOf('LIN-455'),
    status: 'waiting',
    currentStep: 'your_review',
    waitingOn: { kind: 'review', ask: 'Approve this change?' },
    updatedAt: minutesAgo(70),
    seq: 20,
  }),
];

export const FINISHED_JOBS = [
  jobOf({
    id: '9',
    name: 'Avatar upload',
    source: ticketOf('LIN-438'),
    status: 'done',
    currentStep: 'watch_ci',
    repository: 'acme/api',
    tokens: 184_000,
    updatedAt: minutesAgo(180),
    seq: 9,
  }),
  jobOf({
    id: '7',
    name: 'Email digest',
    source: null,
    status: 'stopped',
    currentStep: 'checks',
    updatedAt: daysAgo(2),
    seq: 7,
  }),
  jobOf({
    id: '5',
    name: 'Team invites',
    source: ticketOf('LIN-436'),
    status: 'failed',
    updatedAt: daysAgo(20),
    seq: 5,
  }),
];

export const SENT_BACK: SavedView = { id: '1', name: 'Sent back', query: 'rounds=2' };
