import type { JobSummary, TemplateSummary } from '@leo/core/api';
import type { Answer } from '@leo/core/ask';
import type { Control } from '@leo/core/controls';
import type { PlanUsage } from '@leo/core/executor';

import { type ApiError, command, get, post } from './api';
import { type Cell, createCell } from './cell';
import { createFinishedJobs } from './finishedJobs';
import { EMPTY, type LeoState } from './leoState';
import { createLoader } from './loader';
import { createOpenedDiff } from './openedDiff';
import { openStream, type Stream } from './stream';
import { createWatchedJobs } from './watchedJobs';

/** Where the web keeps what it knows. Components read it through the hooks in `useLeo.ts`. */
export type LeoStore = Pick<Cell<LeoState>, 'get' | 'subscribe'> & {
  /** Keeps a job's detail loaded and current. Returns the way to stop. */
  readonly watchJob: (id: string) => () => void;
  /** Loads what a job changed. Ask again when the job has another commit. */
  readonly openDiff: (id: string) => void;
  /** Loads what one run of a step changed, by the `seq` of the line that ended it. */
  readonly openRunDiff: (jobId: string, seq: number) => void;
  /** Loads the newest finished jobs, once. They stay current from then on. */
  readonly openHistory: () => void;
  /** Loads the page after the last finished job there is. */
  readonly loadOlder: () => void;
  /** Answers an open item. The stream brings what comes of it. Returns what went wrong. */
  readonly answer: (itemId: string, answer: Answer) => Promise<ApiError | null>;
  /** Steers a job. The stream brings what comes of it. Returns why Leo refused, or null. */
  readonly control: (jobId: string, control: Control, body?: object) => Promise<string | null>;
};

export type LiveStore = LeoStore & {
  /** Loads everything and follows Leo's events. Returns the way to stop. */
  readonly connect: () => () => void;
};

export const createLeoStore = (): LiveStore => {
  const state = createCell(EMPTY);
  let stream: Stream | null = null;
  const { load, receive } = createLoader(state, () => stream?.restart());
  const watched = createWatchedJobs(state, load);
  const finished = createFinishedJobs(state, load);
  const diff = createOpenedDiff(state);

  const loadAll = (): void => {
    void load(get<readonly TemplateSummary[]>('/api/templates'), (templates) => ({ templates }));
    void load(get<readonly JobSummary[]>('/api/jobs'), (jobs) => ({ jobs }));
    void load(get<PlanUsage | null>('/api/usage'), (plan) => ({ plan }));
    watched.reload();
    finished.reload();
    diff.reload();
  };

  return {
    get: state.get,
    subscribe: state.subscribe,
    watchJob: watched.watchJob,
    openDiff: diff.openDiff,
    openRunDiff: diff.openRunDiff,
    openHistory: finished.openHistory,
    loadOlder: finished.loadOlder,
    answer: async (itemId, answer) => (await post(`/api/inbox/${itemId}/resolve`, answer)).error,
    control: (jobId, control, body = {}) => command(`/api/jobs/${jobId}/${control}`, body),
    connect: () => {
      const onConnection = (connection: LeoState['connection']) => {
        state.set({ ...state.get(), connection });
      };
      stream = openStream({ onConnection, onStart: loadAll, onMessage: receive });
      return stream.close;
    },
  };
};
