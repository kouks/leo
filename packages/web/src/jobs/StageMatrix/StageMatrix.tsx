import type { ReactNode } from 'react';

import { TextLink } from '@/ui/TextLink/TextLink';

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
  /** Sits at the end of the header: a link to edit the template. */
  readonly end?: ReactNode;
};

/** A template's jobs, one a row, with a dot in the column of the step each one is in. */
export const StageMatrix = (props: StageMatrixProps) => {
  const { columns, minWidth } = useStageMatrix(props);
  return (
    <div className={css.scroller}>
      <table className={css.table} style={{ minWidth }}>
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
    </div>
  );
};
