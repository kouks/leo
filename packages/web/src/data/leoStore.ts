import type { JobSummary, SavedView, TemplateSummary } from '@leo/core/api';
import type { Answer } from '@leo/core/ask';
import type { Control } from '@leo/core/controls';
import type { PlanUsage } from '@leo/core/executor';
import type { IntegrationSummary } from '@leo/core/integrationApi';

import { type ApiError, attempt, get, post } from './api';
import { type Cell, createCell } from './cell';
import { type ChangeIntegration, createIntegrationChange } from './integrationChange';
import { EMPTY, type LeoState } from './leoState';
import { createLoader } from './loader';
import { NEW_JOB_ACTIONS, type NewJobActions } from './newJobActions';
import { createOpenedDiff } from './openedDiff';
import { createViewActions, type ViewActions } from './viewActions';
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
  /** Saves, changes and deletes the owner's views. */
  readonly views: ViewActions;
  /** Answers an open item. The stream brings what comes of it. Returns what went wrong. */
  readonly answer: (itemId: string, answer: Answer) => Promise<ApiError | null>;
  /** Steers a job. The stream brings what comes of it. Returns why Leo refused, or null. */
  readonly control: (jobId: string, control: Control, body?: object) => Promise<string | null>;
  /** Switches an integration on or off, or sets it up. Returns why Leo refused, or null. */
  readonly changeIntegration: ChangeIntegration;
  /** Starts a job, and finds what it can be given. */
  readonly newJob: NewJobActions;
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
  const diff = createOpenedDiff(state);

  const loadAll = (): void => {
    void load(get<readonly TemplateSummary[]>('/api/templates'), (templates) => ({ templates }));
    void load(get<readonly JobSummary[]>('/api/jobs'), (jobs) => ({ jobs }));
    void load(get<readonly JobSummary[]>('/api/jobs?finished=true'), (finished) => ({ finished }));
    void load(get<readonly SavedView[]>('/api/views'), (views) => ({ views }));
    void load(get<readonly IntegrationSummary[]>('/api/integrations'), (integrations) => ({
      integrations,
    }));
    void load(get<PlanUsage | null>('/api/usage'), (plan) => ({ plan }));
    watched.reload();
    diff.reload();
  };

  return {
    ...{ get: state.get, subscribe: state.subscribe },
    watchJob: watched.watchJob,
    openDiff: diff.openDiff,
    openRunDiff: diff.openRunDiff,
    views: createViewActions(state),
    answer: async (itemId, answer) => (await post(`/api/inbox/${itemId}/resolve`, answer)).error,
    control: async (jobId, control, body = {}) =>
      (await attempt('POST', `/api/jobs/${jobId}/${control}`, body)).problem?.error ?? null,
    changeIntegration: createIntegrationChange(state),
    newJob: NEW_JOB_ACTIONS,
    connect: () => {
      const onConnection = (connection: LeoState['connection']) => {
        state.set({ ...state.get(), connection });
      };
      stream = openStream({ onConnection, onStart: loadAll, onMessage: receive });
      return stream.close;
    },
  };
};
