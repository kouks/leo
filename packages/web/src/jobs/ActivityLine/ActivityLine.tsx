import type { Activity } from '@leo/core/activity';

import { clock } from '../clock';
import * as css from './ActivityLine.css';

export type ActivityLineProps = Pick<Activity, 'at' | 'text' | 'code' | 'isFromOwner'> & {
  /** Whether no agent has read it yet. */
  readonly isUnread?: boolean;
};

/** One thing that a job did, and when. */
export const ActivityLine = (props: ActivityLineProps) => {
  const { at, text, code, isFromOwner = false, isUnread = false } = props;
  return (
    <div className={isFromOwner ? css.owners : css.root}>
      <time className={css.time} dateTime={at}>
        {clock(at)}
      </time>
      <span className={css.text}>
        {text} {code !== undefined && <code>{code}</code>}
        {isUnread && <span className={css.unread}>· not read yet</span>}
      </span>
    </div>
  );
};
