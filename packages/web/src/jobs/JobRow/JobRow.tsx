import type { ReactNode } from 'react';
import { Link } from 'react-aria-components';

import { TextLink } from '@/ui/TextLink/TextLink';

import type { Column, ListedJob } from '../listedJob';
import * as row from '../StageRow/StageRow.css';
import { isOver } from '../stages';
import { StepBar } from '../StepBar/StepBar';
import * as css from './JobRow.css';

export type JobRowProps = { readonly job: ListedJob; readonly columns: readonly Column[] };

const CELLS: Readonly<Record<Column, (job: ListedJob) => ReactNode>> = {
  source: ({ source }) => source && <TextLink href={source.url}>{source.ref}</TextLink>,
  template: ({ template }) => <TextLink href={template.href}>{template.title}</TextLink>,
  step: (job) => <StepBar {...job} />,
  rounds: ({ rounds }) => rounds,
  usage: ({ usage }) => usage,
  started: ({ started }) => started,
  changed: ({ changed }) => changed,
};

/** A job in a list. The row is a link to the job, with its other links on top. */
export const JobRow = ({ job, columns }: JobRowProps) => (
  <tr className={isOver(job) ? row.over : row.row}>
    <th className={css.name} scope="row">
      <Link className={row.link} href={job.href}>
        <span className={row.number}>{job.id} </span>
        {job.name}
      </Link>
    </th>
    {columns.map((column) => (
      <td key={column} className={`${row.meta} ${css.columns[column]}`}>
        {CELLS[column](job)}
      </td>
    ))}
  </tr>
);
