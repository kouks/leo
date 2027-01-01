import type { ChangedFile, DiffLine } from '@leo/core/api';

import * as css from './DiffView.css';

export type DiffViewProps = { readonly file: ChangedFile };

const SIGNS = { add: '+', delete: '-', context: '\u00a0' } as const;

const row = ({ kind, old, new: now, text }: DiffLine) => (
  <tr key={`${kind} ${now ?? old}`} className={css.lines[kind]}>
    <td className={css.number}>
      {SIGNS[kind]} {now ?? old}
    </td>
    <td className={css.text}>{text}</td>
  </tr>
);

/** Why there are no lines to show, if there are none. */
const reasonOf = ({ added, hunks }: ChangedFile): string | null => {
  if (hunks === null) return added === null ? 'Binary file' : 'Too long to show';
  return hunks.length === 0 ? 'No lines changed' : null;
};

/** What changed in one file. The box scrolls sideways, so that long lines stay whole. */
export const DiffView = ({ file }: DiffViewProps) => {
  const reason = reasonOf(file);
  if (reason !== null) return <p className={css.reason}>{reason}</p>;
  return (
    <div className={css.root} role="region" aria-label={file.path} tabIndex={0}>
      <table className={css.table}>
        {file.hunks?.map((lines, index) => (
          <tbody key={index} className={css.hunk}>
            {lines.map(row)}
          </tbody>
        ))}
      </table>
    </div>
  );
};
