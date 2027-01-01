import type { ChangedFile, JobSummary } from '@leo/core/api';

import { PickRow } from '@/ui/PickRow/PickRow';

import { DiffView } from '../DiffView/DiffView';
import { LineCounts } from '../LineCounts/LineCounts';
import * as css from './JobChanges.css';
import { useJobChanges } from './JobChanges.hooks';

export type JobChangesProps = { readonly job: Pick<JobSummary, 'id' | 'commit'> };

const statOf = ({ added, removed }: ChangedFile) =>
  added === null || removed === null ? 'Binary' : <LineCounts added={added} removed={removed} />;

/** The files a job changed, and the lines of the one that is picked. */
export const JobChanges = (props: JobChangesProps) => {
  const { words, files, picked, isCut, pick } = useJobChanges(props);
  if (picked === null) return <p className={css.words}>{words}</p>;
  return (
    <div className={css.root}>
      <ul className={css.files} aria-label="Changed files">
        {files.map((file) => (
          <li key={file.path}>
            <PickRow isPicked={file === picked} onPick={pick(file)}>
              <code className={css.path}>
                {file.oldPath !== undefined && `${file.oldPath} → `}
                {file.path}
              </code>
              <span className={css.stat}>{statOf(file)}</span>
            </PickRow>
          </li>
        ))}
      </ul>
      {isCut && <p className={css.cut}>Too big to show in full</p>}
      <div className={css.diff}>
        <DiffView key={picked.path} file={picked} />
      </div>
    </div>
  );
};
