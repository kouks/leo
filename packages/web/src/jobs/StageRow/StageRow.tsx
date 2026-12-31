import { Link, VisuallyHidden } from 'react-aria-components';

import type { Stage, StageJob } from '../stages';
import * as css from './StageRow.css';
import { useStageRow } from './StageRow.hooks';

export type StageRowProps = { readonly steps: readonly Stage[]; readonly job: StageJob };

/** A job in the stage matrix. All of the row is one link to the job. */
export const StageRow = (props: StageRowProps) => {
  const { where, stages } = useStageRow(props);
  const { number, name, source, updated, href } = props.job;
  return (
    <tr className={css.row}>
      <th className={css.name} scope="row">
        <Link className={css.link} href={href}>
          <span className={css.number}>{number} </span>
          {name}
          <VisuallyHidden>, {where}</VisuallyHidden>
        </Link>
      </th>
      <td className={css.meta}>{source}</td>
      {stages.map(({ key, state }) => (
        <td key={key} className={css.tracks[state]}>
          <span className={css.dots[state]} />
        </td>
      ))}
      <td className={css.meta}>{updated}</td>
    </tr>
  );
};
