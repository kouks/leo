import type { FinishedJobs } from '@leo/core/api';

import { get } from './api';
import type { Cell } from './cell';
import type { LeoState } from './leoState';
import type { Loader } from './loader';

/** The finished jobs, a page at a time, from when the owner first looks at them. */
export const createFinishedJobs = (state: Cell<LeoState>, load: Loader['load']) => {
  let isOpen = false;
  const loadNewest = (): void => {
    void load(get<FinishedJobs>('/api/jobs?finished=true'), (finished) => ({ finished }));
  };
  return {
    reload: () => {
      if (isOpen) loadNewest();
    },
    openHistory: () => {
      if (isOpen) return;
      isOpen = true;
      // Before the stream begins there is no need: its start loads them.
      if (state.get().connection !== 'connecting') loadNewest();
    },
    loadOlder: () => {
      const before = state.get().finished?.jobs.at(-1)?.seq;
      if (before === undefined) return;
      void load(get<FinishedJobs>(`/api/jobs?finished=true&before=${before}`), (older) => {
        // Asked twice, the same page comes twice: it still goes after the job it was asked for.
        const newer = state.get().finished?.jobs.filter(({ seq }) => seq >= before) ?? [];
        return older === null ? {} : { finished: { ...older, jobs: [...newer, ...older.jobs] } };
      });
    },
  };
};
