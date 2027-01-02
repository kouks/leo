import type { Engine } from '@leo/core/engine';
import type { EventLog, LoggedEvent } from '@leo/core/eventLog';
import { isOver, jobState } from '@leo/core/jobState';

import type { JobClones } from '../git/jobClones';
import type { JobFiles } from '../git/jobFiles';
import type { Output } from '../output';
import { sourceOf } from './newJob';

const HOUR_MS = 3_600_000;
const ENDS: ReadonlySet<LoggedEvent['type']> = new Set(['done', 'stopped', 'failed']);

export type TidyOptions = {
  readonly log: EventLog;
  readonly files: Pick<JobFiles, 'isMade' | 'kept' | 'remove'>;
  readonly clones: Pick<JobClones, 'collect'>;
  readonly ended: Engine['ended'];
  readonly keepFailedHours: number;
  readonly complain: Output['complain'];
};

/** Whether Leo has no more use for the files of a job, and neither has its owner. */
const isDue = (events: readonly LoggedEvent[], keepFailedHours: number): boolean => {
  const last = events.at(-1);
  // Files of a job that is not in the log: its database is gone.
  if (last === undefined) return true;
  const { status } = jobState(events);
  if (status !== 'failed') return isOver({ status });
  return Date.now() - Date.parse(last.at) >= keepFailedHours * HOUR_MS;
};

/** Looks once through all files that are there, and removes those that are due. */
const createSweep = (options: TidyOptions): ((isStopped: () => boolean) => Promise<void>) => {
  const { log, files, clones, ended, keepFailedHours, complain } = options;
  /** Jobs that could not be removed, which the owner is told once. */
  const stuck = new Set<string>();

  const remove = async (jobId: string, events: readonly LoggedEvent[]): Promise<void> => {
    await ended(jobId);
    // There is no way back from this, so the mirror has to have the job's last commit first.
    if (events.length > 0 && files.isMade(jobId)) {
      await clones.collect(sourceOf(jobState(events)), null);
    }
    await files.remove(jobId);
  };
  return async (isStopped) => {
    for (const jobId of await files.kept()) {
      const events = log.eventsOf(jobId);
      if (isStopped() || !isDue(events, keepFailedHours)) continue;
      try {
        await remove(jobId, events);
      } catch (error) {
        if (stuck.has(jobId)) continue;
        stuck.add(jobId);
        complain(`Job ${jobId} is over, and keeps its files: ${(error as Error).message}`);
      }
    }
  };
};

/**
 * Removes the files of jobs that are over: of those that were left, of each job as it ends, and of
 * a failed one some time later. Returns the way to stop, which resolves once nothing is under way.
 */
export const tidyJobs = (options: TidyOptions): (() => Promise<void>) => {
  const sweep = createSweep(options);
  let isStopped = false;
  let last = Promise.resolve();
  /** One at a time: two would be after the same files. */
  const again = () => {
    last = last
      .then(() => sweep(() => isStopped))
      .catch((error: unknown) => {
        options.complain(`Cannot look for files of old jobs: ${(error as Error).message}`);
      });
  };
  again();
  const unsubscribe = options.log.subscribe(({ type }) => {
    if (ENDS.has(type)) again();
  });
  const timer = setInterval(again, HOUR_MS).unref();
  return async () => {
    isStopped = true;
    unsubscribe();
    clearInterval(timer);
    await last;
  };
};
