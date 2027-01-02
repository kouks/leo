import type { JobSummary } from '@leo/core/api';

import { href } from '@/routes';

import type { JobListProps } from './JobList/JobList';
import { listedJobOf, stageJobOf } from './jobRows';
import { type Column, COLUMNS } from './listedJob';
import type { Known } from './properties';
import type { StageMatrixProps } from './StageMatrix/StageMatrix';
import { isOver } from './stages';
import type { View } from './view';
import type { JobGroup } from './viewJobs';

/** How many jobs that are over a table begins with. */
const FEW = 10;

/** A group of jobs: along the steps of their template, or a list. */
export type JobTable =
  | { readonly id: string; readonly matrix: StageMatrixProps }
  | { readonly id: string; readonly list: JobListProps };

type Options = {
  readonly view: View;
  readonly known: Known;
  /** The tables that show all of their jobs, by id. */
  readonly whole: readonly string[];
  readonly onWhole: (id: string) => void;
};

/** The jobs to show, and the way to the rest. */
const startOf = (jobs: readonly JobSummary[], onMore: () => void) => {
  const rest = new Set(jobs.filter(isOver).slice(FEW));
  return {
    first: jobs.filter((job) => !rest.has(job)),
    more: rest.size === 0 ? undefined : { count: rest.size, onPress: onMore },
  };
};

export const tableOf = (
  { id, title, jobs }: JobGroup,
  { view, known, whole, onWhole }: Options,
): JobTable => {
  const start = startOf(jobs, () => {
    onWhole(id);
  });
  const { first, more } = whole.includes(id) ? { first: jobs, more: undefined } : start;
  const template =
    view.group === 'template' ? known.templates.find(({ name }) => name === id) : undefined;
  if (template !== undefined) {
    const rows = first.map((job) => stageJobOf(job, known));
    const { steps } = template;
    const page = href('template', id);
    return {
      id,
      matrix: { title: template.title, href: page, steps, jobs: rows, count: jobs.length, more },
    };
  }
  return {
    id,
    list: {
      group: title === null ? undefined : { title, count: jobs.length },
      columns: (Object.keys(COLUMNS) as Column[]).filter((column) => view.columns.includes(column)),
      jobs: first.map((job) => listedJobOf(job, known)),
      more,
    },
  };
};
