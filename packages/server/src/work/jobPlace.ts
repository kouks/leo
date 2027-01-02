import type { EventLog } from '@leo/core/eventLog';
import { isOver, jobState } from '@leo/core/jobState';
import { AGENT_IMAGE } from '@leo/runner/docker/image';
import { checkDocker, dockerProblem, removeLeftContainers } from '@leo/runner/docker/readyDocker';

import { hostFiles, type JobFiles } from '../git/jobFiles';
import { volumeFiles } from '../git/volumeFiles';

const unfinishedIn = (log: EventLog): readonly string[] =>
  Array.from({ length: log.jobCount() }, (_, index) => String(index + 1)).filter(
    (id) => !isOver(jobState(log.eventsOf(id))),
  );

export type JobPlace = {
  readonly files: JobFiles;
  /**
   * Makes sure that the unfinished jobs can go on here, with nobody else at work on them. Only for
   * a Leo that has the data folder to itself. What it throws is for the owner.
   */
  readonly makeReady: (log: EventLog) => Promise<void>;
};

/** Where the jobs run: in Docker, or on this computer with the owner's rights. */
export const jobPlace = (home: string, hasDocker: boolean): JobPlace => {
  // The end-to-end tests have an image with a stand-in for Claude.
  const image = process.env['LEO_AGENT_IMAGE'] ?? AGENT_IMAGE;
  const files = hasDocker ? volumeFiles({ dataDir: home, image }) : hostFiles(home);
  return {
    files,
    makeReady: async (log) => {
      // It would start from scratch, without a word.
      const moved = unfinishedIn(log).find(files.isElsewhere);
      if (moved !== undefined) {
        const [was, flag] = hasDocker ? ['without', 'with'] : ['in', 'without'];
        throw dockerProblem(
          `Job ${moved} was started ${was} Docker. Finish or stop it ${flag} --no-docker first.`,
        );
      }
      if (!hasDocker) return;
      await checkDocker(image);
      await removeLeftContainers(home);
    },
  };
};
