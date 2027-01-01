import type { Activity } from '@leo/core/activity';

import { ActivityLine } from '../ActivityLine/ActivityLine';
import { StepRun, type StepRunProps } from '../StepRun/StepRun';
import * as css from './ActivityList.css';
import { useActivityList } from './ActivityList.hooks';

export type ActivityListProps = Pick<StepRunProps, 'steps' | 'job'> & {
  /** Newest first. */
  readonly activity: readonly Activity[];
  /** Which runs the owner opened or shut, by id. The others are open until they end. */
  readonly opened: Readonly<Record<number, boolean>>;
  readonly onOpenChange: (run: number, isOpen: boolean) => void;
};

/** What a job did: each run of a step, and between them what happened to the job itself. */
export const ActivityList = (props: ActivityListProps) => {
  const { parts, seen } = useActivityList(props);
  const { steps, job } = props;
  return (
    <ol className={css.root}>
      {parts.map((part) => (
        <li key={part.id} className={part.isNew ? css.newItem : css.item}>
          {part.run === undefined ? (
            <div className={css.line}>
              <ActivityLine {...part.line} />
            </div>
          ) : (
            <StepRun
              run={part.run}
              steps={steps}
              job={job}
              seen={seen}
              isOpen={part.isOpen}
              onOpenChange={part.handleOpenChange}
            />
          )}
        </li>
      ))}
    </ol>
  );
};
