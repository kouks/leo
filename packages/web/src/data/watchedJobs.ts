import type { JobDetail } from '@leo/core/api';

import { get } from './api';
import type { Cell } from './cell';
import type { LeoState } from './leoState';
import type { Loader } from './loader';

/** The jobs on screen, with all there is to know about each. */
export const createWatchedJobs = (state: Cell<LeoState>, load: Loader['load']) => {
  const watched = new Set<string>();
  const loadJob = (id: string): void => {
    void load(get<JobDetail>(`/api/jobs/${encodeURIComponent(id)}`), (detail) =>
      watched.has(id) ? { details: { ...state.get().details, [id]: detail ?? 'missing' } } : {},
    );
  };
  return {
    reload: () => {
      watched.forEach(loadJob);
    },
    watchJob: (id: string) => {
      watched.add(id);
      // Before the stream begins there is no need: its start loads the job.
      if (state.get().connection !== 'connecting') loadJob(id);
      return () => {
        watched.delete(id);
        const others = Object.entries(state.get().details).filter(([key]) => key !== id);
        state.set({ ...state.get(), details: Object.fromEntries(others) });
      };
    },
  };
};
