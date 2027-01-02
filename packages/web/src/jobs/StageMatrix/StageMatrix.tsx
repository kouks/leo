import type { ReactNode } from 'react';

import { TextLink } from '@/ui/TextLink/TextLink';

import { ShowMore, type ShowMoreProps } from '../ShowMore/ShowMore';
import { StageRow } from '../StageRow/StageRow';
import type { Stage, StageJob } from '../stages';
import * as css from './StageMatrix.css';
import { useStageMatrix } from './StageMatrix.hooks';

export type StageMatrixProps = {
  readonly title: string;
  /** The template's page. */
  readonly href: string;
  readonly steps: readonly Stage[];
  readonly jobs: readonly StageJob[];
  /** How many jobs the template has, shown or not. Beside its title. */
  readonly count?: number;
  /** The jobs that are not shown, and the way to show them. */
  readonly more?: ShowMoreProps | undefined;
  /** Sits at the end of the header: a link to edit the template. */
  readonly end?: ReactNode;
};

/** A template's jobs, one a row, with a dot in the column of the step each one is in. */
export const StageMatrix = (props: StageMatrixProps) => {
  const { columns, minWidth } = useStageMatrix(props);
  return (
    <div className={props.count === undefined ? css.scroller : css.group}>
      <table className={css.table} style={{ minWidth }} aria-label={props.title}>
        <colgroup>
          {columns.map((width, index) => (
            <col key={index} style={{ width }} />
          ))}
          <col />
        </colgroup>
        <thead>
          <tr>
            <th className={css.title} scope="col" colSpan={2}>
              <TextLink href={props.href}>{props.title}</TextLink>
              {props.count !== undefined && (
                <>
                  {' '}
                  <span className={css.count}>{props.count}</span>
                </>
              )}
            </th>
            {props.steps.map(({ key, name }) => (
              <th key={key} className={css.stage} scope="col">
                {name}
              </th>
            ))}
            <td className={css.end}>{props.end}</td>
          </tr>
        </thead>
        <tbody>
          {props.jobs.map((job) => (
            <StageRow key={job.id} steps={props.steps} job={job} />
          ))}
        </tbody>
      </table>
      {props.more !== undefined && <ShowMore {...props.more} />}
    </div>
  );
};
