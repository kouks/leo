import type { FoundInput } from '@leo/core/integration';
import type { NewJob, Queue } from '@leo/core/newJob';

import { type Attempt, attempt, get } from './api';

/** What the form of a new job asks of Leo. Nothing of it stays in the store. */
export type NewJobActions = {
  /** What an ID or an address stands for. */
  readonly find: (type: string, ref: string) => Promise<Attempt<FoundInput>>;
  /** What fits the owner's words, best first. */
  readonly search: (type: string, words: string) => Promise<Attempt<readonly FoundInput[]>>;
  /** How many jobs one that starts now would wait behind. Null when Leo doesn't answer. */
  readonly ahead: () => Promise<number | null>;
  readonly start: (job: NewJob) => Promise<Attempt<{ readonly id: string }>>;
};

const queryOf = (query: Readonly<Record<string, string>>) => new URLSearchParams(query).toString();

export const NEW_JOB_ACTIONS: NewJobActions = {
  find: (type, ref) => attempt('GET', `/api/inputs/resolve?${queryOf({ type, ref })}`),
  search: (type, q) => attempt('GET', `/api/inputs/search?${queryOf({ type, q })}`),
  ahead: async () => (await get<Queue>('/api/queue')).value?.ahead ?? null,
  start: (job) => attempt('POST', '/api/jobs', job),
};
