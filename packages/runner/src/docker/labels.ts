import { createHash } from 'node:crypto';

/** The label with the data folder of the Leo that made something in Docker. */
export const HOME_LABEL = 'leo.home';
/** The label with the id of the job that it is for. */
export const JOB_LABEL = 'leo.job';

/** What the names of all that start with. Several Leos may share one Docker. */
export const nameOfLeo = (home: string): string =>
  `leo-${createHash('sha256').update(home).digest('hex').slice(0, 8)}`;
