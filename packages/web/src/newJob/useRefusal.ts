import { useState } from 'react';

import type { Problem } from '@leo/core/problem';

/** Why Leo did not start the job, until the owner changes what was wrong. */
export const useRefusal = () => {
  const [refusal, setRefusal] = useState<Problem | null>(null);
  /** What they have changed since. */
  const [changed, setChanged] = useState<readonly string[]>([]);
  return {
    /** Another one each time that Leo refuses. */
    refusal,
    problemOf: (name: string): string | undefined =>
      changed.includes(name) ? undefined : refusal?.fields?.[name],
    handleChanged: (name: string): void => {
      setChanged((others) => [...others, name]);
    },
    handleRefusal: (problem: Problem): void => {
      setRefusal(problem);
      setChanged([]);
    },
  };
};
