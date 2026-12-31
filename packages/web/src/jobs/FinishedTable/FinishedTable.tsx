import { Link } from 'react-aria-components';

import { Chip } from '@/ui/Chip/Chip';

import type { statusOf } from '../jobStatus';
import * as row from '../StageRow/StageRow.css';
import * as css from './FinishedTable.css';

export type FinishedTableProps = {
  readonly jobs: readonly {
    readonly id: string;
    readonly name: string;
    readonly source: string;
    /** The template's title. */
    readonly template: string;
    readonly ending: ReturnType<typeof statusOf>;
    readonly rounds: number;
    readonly finished: string;
    readonly href: string;
  }[];
};

/** Jobs that are over, one a row. All of a row is one link to its job. */
export const FinishedTable = ({ jobs }: FinishedTableProps) => (
  <div className={css.scroller}>
    <table className={css.table}>
      <thead>
        <tr>
          {['Job', 'Source', 'Template', 'Ended', 'Rounds', 'Finished'].map((name) => (
            <th key={name} className={css.head} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {jobs.map(({ id, name, source, template, ending, rounds, finished, href }) => (
          <tr key={id} className={row.row}>
            <th className={row.name} scope="row">
              <Link className={row.link} href={href}>
                <span className={row.number}>{id} </span>
                {name}
              </Link>
            </th>
            <td className={row.meta}>{source}</td>
            <td className={row.meta}>{template}</td>
            <td className={row.meta}>
              <Chip tone={ending.tone}>{ending.label}</Chip>
            </td>
            <td className={row.meta}>{rounds}</td>
            <td className={row.meta}>{finished}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
