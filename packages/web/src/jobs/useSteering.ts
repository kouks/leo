import { useRef } from 'react';

import type { Control } from '@leo/core/controls';

import { useControl } from '@/data/useLeo';
import { showToast } from '@/ui/toasts';

/**
 * Steers a job, one thing at a time, and tells the owner when Leo refuses. Returns whether it was
 * done. The activity says what came of it.
 */
export const useSteering = (jobId: string) => {
  const send = useControl();
  const isBusy = useRef(false);
  return async (control: Control, body?: object): Promise<boolean> => {
    if (isBusy.current) return false;
    isBusy.current = true;
    const problem = await send(jobId, control, body);
    isBusy.current = false;
    if (problem !== null) showToast({ text: problem });
    return problem === null;
  };
};
