import type { LoggedEvent } from '@leo/core/eventLog';
import { jobState } from '@leo/core/jobState';

import type { CommitRange } from '../git/jobClones';
import { Refusal } from '../http/request';

/**
 * The commits between which a job made its changes. Null when it has made none. `run` is the `seq`
 * of the event that ended one of its runs, and asks for the changes of that run alone.
 */
export const rangeOf = (events: readonly LoggedEvent[], run: string | null): CommitRange | null => {
  if (run === null) {
    const { commit } = jobState(events);
    return commit === null ? null : { from: null, to: commit };
  }
  const index = events.findIndex(({ seq }) => seq === Number(run));
  const end = events[index];
  if (end?.type !== 'step_ended' || end.commit === undefined || end.changes === undefined) {
    throw new Refusal(404, 'That is not a run of this job that changed something.');
  }
  return { from: jobState(events.slice(0, index)).commit, to: end.commit };
};
