import type { JobDiff } from '@leo/core/api';

import { get } from './api';
import type { Cell } from './cell';
import type { LeoState } from './leoState';

const pathOf = (jobId: string) => `/api/jobs/${encodeURIComponent(jobId)}/diff`;

/** What the opened job changed, and its runs. The last job's stays until another is opened. */
export const createOpenedDiff = (state: Cell<LeoState>) => {
  let opened: { readonly jobId: string } | null = null;
  const load = async (): Promise<void> => {
    const asked = opened;
    if (asked === null) return;
    const { jobId } = asked;
    const { value } = await get<JobDiff>(pathOf(jobId));
    // An answer that took longer than the next one is the older diff.
    if (opened !== asked) return;
    state.set({ ...state.get(), diff: { jobId, changes: value ?? 'failed' } });
  };
  const loadRun = async (jobId: string, seq: number): Promise<void> => {
    const { value } = await get<JobDiff>(`${pathOf(jobId)}?run=${seq}`);
    const { runDiffs, ...others } = state.get();
    state.set({ ...others, runDiffs: { ...runDiffs, [seq]: value ?? 'failed' } });
  };
  return {
    reload: () => {
      void load();
      // A run that is over changes nothing more. One that failed to load is asked for again.
      const { runDiffs, ...others } = state.get();
      const loaded = Object.entries(runDiffs).filter(([, diff]) => diff !== 'failed');
      state.set({ ...others, runDiffs: Object.fromEntries(loaded) });
    },
    openDiff: (jobId: string) => {
      opened = { jobId };
      void load();
    },
    openRunDiff: (jobId: string, seq: number) => void loadRun(jobId, seq),
  };
};
