import { useRunDiff } from '@/data/useLeo';

import type { RunPartsProps } from './RunParts';

export const useRunParts = ({ jobId, ending: { seq, end } }: RunPartsProps) => {
  const diff = useRunDiff(jobId, end?.changes ? seq : null);
  return { spec: end?.spec, checks: end?.checks, hasChanges: end?.changes !== undefined, diff };
};
