import type { Activity } from '@leo/core/api';

import * as css from './ActivityList.css';
import { useActivityList } from './ActivityList.hooks';

export type ActivityListProps = {
  /** Newest first. */
  readonly activity: readonly Activity[];
};

/** What a job did, a line each. A line that comes while the list is open moves in. */
export const ActivityList = (props: ActivityListProps) => {
  const { lines } = useActivityList(props);
  return (
    <ol className={css.root}>
      {lines.map(({ seq, at, time, text, code, isNew }) => (
        <li key={seq} className={isNew ? css.newLine : css.line}>
          <time className={css.time} dateTime={at}>
            {time}
          </time>
          <span className={css.text}>
            {text} {code !== undefined && <code>{code}</code>}
          </span>
        </li>
      ))}
    </ol>
  );
};
