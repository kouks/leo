import { useJobDiff } from '@/data/useLeo';

import { checksLine } from '../checkResult';
import type { WorkSummaryProps } from './WorkSummary';

export const useWorkSummary = ({ job: { id, commit }, checks }: WorkSummaryProps) => {
  const diff = useJobDiff(id, commit);
  return { hasChanges: commit !== null, diff, checks: checksLine(checks) };
};
