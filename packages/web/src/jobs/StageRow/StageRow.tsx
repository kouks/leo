import { Link, VisuallyHidden } from 'react-aria-components';

import { Chip } from '@/ui/Chip/Chip';
import { TextLink } from '@/ui/TextLink/TextLink';

import type { Stage, StageJob } from '../stages';
import * as css from './StageRow.css';
import { useStageRow } from './StageRow.hooks';

export type StageRowProps = { readonly steps: readonly Stage[]; readonly job: StageJob };

/** A job in the stage matrix. The row is a link to the job, with its source a link of its own on top. */
export const StageRow = (props: StageRowProps) => {
  const { ending, where, stages } = useStageRow(props);
  const { number, name, source, updated, href } = props.job;
  return (
    <tr className={ending === null ? css.row : css.over}>
      <th className={css.name} scope="row">
        <Link className={css.link} href={href}>
          <span className={css.number}>{number} </span>
          {name}
          <VisuallyHidden>, {where}</VisuallyHidden>
        </Link>
      </th>
      <td className={css.meta}>
        {source !== null && <TextLink href={source.url}>{source.ref}</TextLink>}
      </td>
      {stages.map(({ key, state }) => (
        <td key={key} className={css.tracks[state]}>
          <span className={css.dots[state]} />
        </td>
      ))}
      <td className={css.meta}>
        {ending !== null && (
          <span className={css.ending}>
            <Chip tone={ending.tone}>{ending.label}</Chip>{' '}
          </span>
        )}
        {updated}
      </td>
    </tr>
  );
};
