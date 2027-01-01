import { Link } from 'react-aria-components';

import type { JobSummary } from '@leo/core/api';

import { Chip } from '@/ui/Chip/Chip';
import { TextLink } from '@/ui/TextLink/TextLink';

import type { statusOf } from '../jobStatus';
import * as row from '../StageRow/StageRow.css';
import * as css from './FinishedTable.css';

export type FinishedTableProps = {
  readonly jobs: readonly {
    readonly id: string;
    readonly name: string;
    readonly source: JobSummary['source'];
    readonly template: { readonly title: string; readonly href: string };
    readonly ending: ReturnType<typeof statusOf>;
    readonly rounds: number;
    readonly finished: string;
    readonly href: string;
  }[];
};

/** Jobs that are over, one a row. A row is a link to its job, with the other links on top. */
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
            <td className={row.meta}>
              {source !== null && <TextLink href={source.url}>{source.ref}</TextLink>}
            </td>
            <td className={row.meta}>
              <TextLink href={template.href}>{template.title}</TextLink>
            </td>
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
