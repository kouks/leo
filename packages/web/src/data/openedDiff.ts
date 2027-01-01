import type { JobDiff } from '@leo/core/api';

import { get } from './api';
import type { Cell } from './cell';
import type { LeoState } from './leoState';

/** What the job in the Diff tab changed. The last one stays until another is opened. */
export const createOpenedDiff = (state: Cell<LeoState>) => {
  let opened: { readonly jobId: string } | null = null;
  const load = async (): Promise<void> => {
    const asked = opened;
    if (asked === null) return;
    const { jobId } = asked;
    const { value } = await get<JobDiff>(`/api/jobs/${encodeURIComponent(jobId)}/diff`);
    // An answer that took longer than the next one is the older diff.
    if (opened !== asked) return;
    state.set({ ...state.get(), diff: { jobId, changes: value ?? 'failed' } });
  };
  return {
    reload: load,
    openDiff: (jobId: string) => {
      opened = { jobId };
      void load();
    },
  };
};
