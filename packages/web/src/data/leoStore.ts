import type { JobDetail, JobSummary, TemplateSummary } from '@leo/core/api';

import { get } from './api';
import { type Cell, createCell } from './cell';
import { EMPTY, type LeoState } from './leoState';
import { createLoader } from './loader';
import { openStream, type Stream } from './stream';

/** Where the web keeps what it knows. Components read it through the hooks in `useLeo.ts`. */
export type LeoStore = Pick<Cell<LeoState>, 'get' | 'subscribe'> & {
  /** Keeps a job's detail loaded and current. Returns the way to stop. */
  readonly watchJob: (id: string) => () => void;
};

export type LiveStore = LeoStore & {
  /** Loads everything and follows Leo's events. Returns the way to stop. */
  readonly connect: () => () => void;
};

export const createLeoStore = (): LiveStore => {
  const state = createCell(EMPTY);
  const watched = new Set<string>();
  let stream: Stream | null = null;
  const { load, receive } = createLoader(state, () => stream?.restart());

  const loadJob = (id: string): void => {
    void load(get<JobDetail>(`/api/jobs/${encodeURIComponent(id)}`), (detail) =>
      watched.has(id) ? { details: { ...state.get().details, [id]: detail ?? 'missing' } } : {},
    );
  };
  const loadAll = (): void => {
    void load(get<readonly TemplateSummary[]>('/api/templates'), (templates) => ({ templates }));
    void load(get<readonly JobSummary[]>('/api/jobs'), (jobs) => ({ jobs }));
    watched.forEach(loadJob);
  };

  return {
    get: state.get,
    subscribe: state.subscribe,
    watchJob: (id) => {
      watched.add(id);
      // Before the stream begins there is no need: its start loads the job.
      if (state.get().connection !== 'connecting') loadJob(id);
      return () => {
        watched.delete(id);
        const others = Object.entries(state.get().details).filter(([key]) => key !== id);
        state.set({ ...state.get(), details: Object.fromEntries(others) });
      };
    },
    connect: () => {
      const onConnection = (connection: LeoState['connection']) => {
        state.set({ ...state.get(), connection });
      };
      stream = openStream({ onConnection, onStart: loadAll, onMessage: receive });
      return stream.close;
    },
  };
};
