import type { ReactNode } from 'react';

import { StageRow } from '../StageRow/StageRow';
import type { Stage, StageJob } from '../stages';
import * as css from './StageMatrix.css';
import { useStageMatrix } from './StageMatrix.hooks';

export type StageMatrixProps = {
  readonly title: string;
  readonly steps: readonly Stage[];
  readonly jobs: readonly StageJob[];
  /** Sits at the end of the header: a link to edit the template. */
  readonly end?: ReactNode;
};

/** A template's jobs, one a row, with a dot in the column of the step each one is in. */
export const StageMatrix = (props: StageMatrixProps) => {
  const { columns, minWidth, focusable } = useStageMatrix(props);
  return (
    <div className={css.scroller} {...focusable}>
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
              {props.title}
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
