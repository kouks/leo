import type { ReactNode } from 'react';

import type { Activity } from '@leo/core/activity';

import { CheckList } from '../CheckList/CheckList';
import { FileRows } from '../FileRows/FileRows';
import { SpecText } from '../SpecText/SpecText';
import * as css from './RunParts.css';
import { useRunParts } from './RunParts.hooks';

export type RunPartsProps = {
  readonly jobId: string;
  /** The line that ended the run. */
  readonly ending: Activity;
};

const part = (label: string, content: ReactNode) => (
  <div className={css.part}>
    <h2 className={css.label}>{label}</h2>
    {content}
  </div>
);

/** What a run of a step made: its spec, its changes or how its checks went. */
export const RunParts = (props: RunPartsProps) => {
  const { spec, checks, hasChanges, diff } = useRunParts(props);
  return (
    <>
      {spec !== undefined && part('Spec', <SpecText spec={spec} />)}
      {hasChanges && part('Changes', <FileRows diff={diff} />)}
      {checks !== undefined && part('Checks', <CheckList checks={checks} isOpen />)}
    </>
  );
};
