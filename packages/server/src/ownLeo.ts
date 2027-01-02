import { chmodSync, closeSync, mkdirSync, openSync } from 'node:fs';
import path from 'node:path';

import type { Engine } from '@leo/core/engine';
import type { Executors } from '@leo/core/executor';
import type { Job } from '@leo/core/job';

import { type CommitRange, createJobClones } from './git/jobClones';
import { openLeo } from './leo';
import type { Output } from './output';
import type { ServeArgs } from './serveArgs';
import { jobPlace } from './work/jobPlace';
import { locateWith } from './work/jobInputs';
import { sourceOf } from './work/newJob';
import { realExecutors } from './work/realExecutors';
import { tidyJobs } from './work/tidyJobs';

export type LeoOptions = ServeArgs & {
  /** The folder with everything Leo keeps. It is made if there is none. */
  readonly home: string;
  readonly complain: Output['complain'];
};

/** The database has tokens in it. SQLite gives the files it puts beside it the same mode. */
const databaseIn = (home: string): string => {
  const file = path.join(home, 'leo.db');
  closeSync(openSync(file, 'a'));
  chmodSync(file, 0o600);
  return file;
};

/** The owner's jobs, and all that they need. */
export const openOwnLeo = async ({ home, hasDocker, keepFailedHours, complain }: LeoOptions) => {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const { files, makeReady, leave } = jobPlace(home, hasDocker);
  const leo = openLeo(databaseIn(home));
  const clones = createJobClones(home, files, locateWith(leo.integrations));
  let executors: Executors;
  try {
    executors = realExecutors({ clones, home, env: process.env, ...leo });
    // Keeps a second Leo out until this one is gone: both would run the same jobs.
    leo.db.exec('pragma locking_mode = exclusive; begin exclusive; commit');
    await makeReady(leo.log);
  } catch (error) {
    leo.db.close();
    throw error;
  }
  return {
    ...leo,
    executors,
    hasBranch: clones.hasBranch,
    diffOf: (job: Job, range: CommitRange) => clones.diff(sourceOf(job), range),
    /** Removes the files of jobs that are over, until the function it returns is called. */
    tidy: ({ ended }: Pick<Engine, 'ended'>) =>
      tidyJobs({ log: leo.log, files, clones, ended, keepFailedHours, complain }),
    /** Leaves nothing running. The database goes last: the next Leo starts once it has that. */
    leave: async () => {
      try {
        await leave();
      } finally {
        leo.db.close();
      }
    },
  };
};
