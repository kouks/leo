import type { JobSummary } from '@leo/core/api';

import { isIn } from './periods';
import { type Known, named, PROPERTIES, type PropertyId } from './properties';
import { isOver } from './stages';
import type { Filters, View } from './view';

const matches = (job: JobSummary, filters: Filters, known: Known): boolean =>
  (Object.entries(filters) as [PropertyId, readonly string[]][]).every(
    ([id, chosen]) =>
      chosen.length === 0 || PROPERTIES[id].of(job, known).some((value) => chosen.includes(value)),
  );

/** Whether a view that shows only some finished jobs shows this one. */
const isCurrent = (job: JobSummary, finished: View['finished'], now: number): boolean =>
  !isOver(job) || finished === 'all' || (finished !== 'hide' && isIn(finished, job.updatedAt, now));

const COMPARE: Readonly<Record<View['order'], (a: JobSummary, b: JobSummary) => number>> = {
  // Later events have higher numbers.
  changed: (a, b) => b.seq - a.seq,
  started: (a, b) => b.startedAt.localeCompare(a.startedAt),
  name: (a, b) => a.name.localeCompare(b.name),
};

/** The jobs that a view shows, in its order. */
export const jobsOf = (
  { filters, finished, order }: View,
  jobs: readonly JobSummary[],
  known: Known,
): readonly JobSummary[] =>
  jobs
    .filter((job) => matches(job, filters, known) && isCurrent(job, finished, known.now))
    .sort(COMPARE[order]);

export type JobGroup = {
  /** The value its jobs share: a template's name, a status. */
  readonly id: string;
  /** Null for the one group of a view that has none. */
  readonly title: string | null;
  readonly jobs: readonly JobSummary[];
};

/** The jobs that a view shows, in its groups. A group without jobs is left out. */
export const groupsOf = (
  view: View,
  jobs: readonly JobSummary[],
  known: Known,
): readonly JobGroup[] => {
  const shown = jobsOf(view, jobs, known);
  const { group } = view;
  if (group === 'none') return shown.length === 0 ? [] : [{ id: '', title: null, jobs: shown }];
  const { name, of } = PROPERTIES[group];
  const byValue = Map.groupBy(shown, (job) => of(job, known)[0]);
  const rest = byValue.get(undefined);
  const values = [...byValue.keys()].filter((value) => value !== undefined);
  return [
    ...named(group, values, known).map(({ id, label }) => ({
      id,
      title: label,
      jobs: byValue.get(id) ?? [],
    })),
    ...(rest === undefined ? [] : [{ id: '', title: `No ${name.toLowerCase()}`, jobs: rest }]),
  ];
};
