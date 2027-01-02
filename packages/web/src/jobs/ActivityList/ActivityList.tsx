import type { Activity } from '@leo/core/activity';

import { ActivityLine } from '../ActivityLine/ActivityLine';
import { StepRun, type StepRunProps } from '../StepRun/StepRun';
import * as css from './ActivityList.css';
import { useActivityList } from './ActivityList.hooks';

export type ActivityListProps = Omit<StepRunProps, 'run' | 'seen' | 'isOpen' | 'onOpenChange'> & {
  /** Newest first. */
  readonly activity: readonly Activity[];
  /** Which runs the owner opened or shut, by id. The others are open until they end. */
  readonly opened: Readonly<Record<number, boolean>>;
  readonly onOpenChange: (run: number, isOpen: boolean) => void;
  /** The run that the owner goes to. Each time, it is a new object. */
  readonly goTo?: { readonly run: number } | null;
};

/** What a job did: each run of a step, and between them what happened to the job itself. */
export const ActivityList = (props: ActivityListProps) => {
  const { parts, seen, shared, target } = useActivityList(props);
  return (
    <ol className={css.root} aria-label="Activity">
      {parts.map((part) => (
        <li
          key={part.id}
          ref={part.id === props.goTo?.run ? target : undefined}
          className={part.isNew ? css.newItem : css.item}
        >
          {part.run === undefined ? (
            <div className={css.line}>
              <ActivityLine {...part.line} isUnread={part.isUnread} />
            </div>
          ) : (
            <StepRun
              {...shared}
              run={part.run}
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
