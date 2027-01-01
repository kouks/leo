import type { JobSummary, Spec } from '@leo/core/api';
import type { CheckResult } from '@leo/core/executor';

import { FileRows } from '../FileRows/FileRows';
import { SpecText } from '../SpecText/SpecText';
import * as css from './WorkSummary.css';
import { useWorkSummary } from './WorkSummary.hooks';

export type WorkSummaryProps = {
  readonly job: Pick<JobSummary, 'id' | 'commit'>;
  readonly spec: Spec | null;
  /** How the last commands went. */
  readonly checks: readonly CheckResult[];
};

/** What the owner approves: what was to be done, what was changed and how that was checked. */
export const WorkSummary = (props: WorkSummaryProps) => {
  const { hasChanges, diff, checks } = useWorkSummary(props);
  return (
    <dl className={css.root}>
      {props.spec !== null && (
        <div className={css.part}>
          <dt className={css.name}>Spec</dt>
          <dd className={css.content}>
            <SpecText spec={props.spec} />
          </dd>
        </div>
      )}
      {hasChanges && (
        <div className={css.part}>
          <dt className={css.name}>Changes</dt>
          <dd className={css.files}>
            <FileRows diff={diff} isFirstOpen />
          </dd>
        </div>
      )}
      {checks !== '' && (
        <div className={css.part}>
          <dt className={css.name}>Checks</dt>
          <dd className={css.content}>{checks}</dd>
        </div>
      )}
    </dl>
  );
};
