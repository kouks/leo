import type { JobStatus } from '@leo/core/job';

import type { Column } from './listedJob';
import type { PropertyId } from './properties';

/** What the Display menu offers, by the word for it in an address. */
export const GROUPINGS = {
  template: 'Template',
  status: 'Status',
  step: 'Step',
  repository: 'Repository',
  none: 'None',
} as const satisfies Partial<Record<PropertyId | 'none', string>>;

export const ORDERS = { changed: 'Last change', started: 'Started', name: 'Name' } as const;

export const FINISHED = { hide: 'Hide', '7d': 'Last 7 days', all: 'All' } as const;

/** The values that a property lets through. One without any lets everything through. */
export type Filters = Readonly<Partial<Record<PropertyId, readonly string[]>>>;

/** Which jobs the owner looks at, and how. */
export type View = {
  readonly filters: Filters;
  readonly group: keyof typeof GROUPINGS;
  readonly order: keyof typeof ORDERS;
  /** Which of the jobs that are over show, of those the filters let through. */
  readonly finished: keyof typeof FINISHED;
  readonly isWaitingOnTop: boolean;
  /** What a list shows of its jobs. */
  readonly columns: readonly Column[];
};

/** The statuses of a job that is over. */
export const OVER: readonly string[] = ['failed', 'stopped', 'done'] satisfies JobStatus[];

/** Every job. What a view says is how it differs from this one. */
export const ALL: View = {
  filters: {},
  group: 'template',
  order: 'changed',
  finished: '7d',
  isWaitingOnTop: false,
  columns: ['source', 'template', 'step', 'rounds', 'changed'],
};

/** What opens when the owner asks for nothing else. */
export const ACTIVE: View = {
  ...ALL,
  filters: { status: ['waiting', 'running', 'paused'] },
  finished: 'hide',
  isWaitingOnTop: true,
};

/** Leo's own views, which stay as they are. */
export const BUILT_IN = [
  { id: 'active', name: 'Active', view: ACTIVE },
  {
    id: 'needs-you',
    name: 'Needs you',
    view: { ...ALL, filters: { needs: ['you'] }, group: 'none', finished: 'hide' },
  },
  {
    id: 'finished',
    name: 'Finished',
    view: {
      ...ALL,
      filters: { status: OVER },
      group: 'none',
      finished: 'all',
    },
  },
  { id: 'all', name: 'All', view: ALL },
] as const satisfies readonly {
  readonly id: string;
  readonly name: string;
  readonly view: View;
}[];
