import type { Activity } from '@leo/core/activity';

import { clock } from '../clock';
import * as css from './ActivityLine.css';

export type ActivityLineProps = Pick<Activity, 'at' | 'text'> & {
  readonly code?: string | undefined;
};

/** One thing that a job did, and when. */
export const ActivityLine = ({ at, text, code }: ActivityLineProps) => (
  <div className={css.root}>
    <time className={css.time} dateTime={at}>
      {clock(at)}
    </time>
    <span className={css.text}>
      {text} {code !== undefined && <code>{code}</code>}
    </span>
  </div>
);
