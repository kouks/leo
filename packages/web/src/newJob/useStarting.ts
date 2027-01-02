import { useEffect, useRef, useState } from 'react';

import type { NewJob } from '@leo/core/newJob';
import type { Problem } from '@leo/core/problem';

import { useNewJobActions } from '@/data/useLeo';
import { replace } from '@/navigation';
import { href } from '@/routes';
import { showToast } from '@/ui/toasts';

/** Starts a job and goes to it, or passes on why Leo refused. */
export const useStarting = (onRefusal: (problem: Problem) => void) => {
  const { start } = useNewJobActions();
  const [isStarting, setIsStarting] = useState(false);
  const isBusy = useRef(false);
  const isHere = useRef(true);

  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
    };
  }, []);

  const handleStart = async (job: NewJob): Promise<void> => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsStarting(true);
    const { value, problem } = await start(job);
    isBusy.current = false;
    // It can take a while, and the owner may have gone on to something else.
    if (!isHere.current) return;
    setIsStarting(false);
    if (value !== null) {
      replace(href('job', value.id));
      return;
    }
    onRefusal(problem);
    if (problem.fields === undefined) showToast({ text: problem.error });
  };

  return { isStarting, handleStart };
};
