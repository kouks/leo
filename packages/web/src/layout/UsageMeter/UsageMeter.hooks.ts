import { dayAndClock } from '@/jobs/clock';
import { useNow } from '@/jobs/useNow';

import type { UsageMeterProps } from './UsageMeter';

export const useUsageMeter = ({ plan }: UsageMeterProps) => {
  const now = useNow();
  // After the reset, what was said before it is no longer true.
  if (plan === null || Date.parse(plan.resetsAt) <= now) return { words: null, percent: null };
  const resets = `resets ${dayAndClock(plan.resetsAt, now)}`;
  if (plan.used === null) {
    return { words: plan.isReached ? `Usage limit, ${resets}` : null, percent: null };
  }
  const percent = Math.round(plan.used * 100);
  return { words: `${percent}% · ${resets}`, percent };
};
