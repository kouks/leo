import { JobRow } from '../JobRow/JobRow';
import * as cell from '../JobRow/JobRow.css';
import { type Column, COLUMNS, type ListedJob } from '../listedJob';
import { ShowMore, type ShowMoreProps } from '../ShowMore/ShowMore';
import * as matrix from '../StageMatrix/StageMatrix.css';
import * as css from './JobList.css';

export type JobListProps = {
  /** What the jobs have in common. Without one, they are all the jobs there are. */
  readonly group?: { readonly title: string; readonly count: number } | undefined;
  /** What it shows besides the job, in order. */
  readonly columns: readonly Column[];
  readonly jobs: readonly ListedJob[];
  /** The jobs that are not shown, and the way to show them. */
  readonly more?: ShowMoreProps | undefined;
};

/** Jobs from any template, one a row: a group of them, or all. */
export const JobList = ({ group, columns, jobs, more }: JobListProps) => (
  <div className={matrix.group}>
    <table className={matrix.table} aria-label={group?.title ?? 'Jobs'}>
      <thead>
        <tr>
          {group === undefined ? (
            <th className={css.jobs} scope="col">
              Job
            </th>
          ) : (
            <th className={css.title} scope="col">
              {group.title} <span className={matrix.count}>{group.count}</span>
            </th>
          )}
          {columns.map((column) => (
            <th key={column} className={`${matrix.end} ${cell.columns[column]}`} scope="col">
              {COLUMNS[column]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {jobs.map((job) => (
          <JobRow key={job.id} job={job} columns={columns} />
        ))}
      </tbody>
    </table>
    {more !== undefined && <ShowMore {...more} />}
  </div>
);
