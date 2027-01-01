import type {
  SDKMessage,
  SDKRateLimitInfo,
  SDKResultMessage,
} from '@anthropic-ai/claude-agent-sdk';
import type { PlanUsage, StepEvent, StepReport } from '@leo/core/executor';
import { z } from 'zod';

const MINUTE_MS = 60_000;

/** The share used of each limit of the plan. Claude Code sends it, and the SDK's types leave it out. */
const WINDOWS = z.object({
  unifiedWindows: z.record(z.string(), z.object({ utilization: z.number().nullish() })),
});

const usedOf = (info: SDKRateLimitInfo): number | null => {
  const { data } = WINDOWS.safeParse(info);
  return data?.unifiedWindows[info.rateLimitType ?? '']?.utilization ?? null;
};

const usageOf = (info: SDKRateLimitInfo, resetsAt: number): PlanUsage => ({
  used: usedOf(info),
  resetsAt: new Date(resetsAt * 1000).toISOString(),
  // With usage credits the agent goes on past the limit.
  isReached: info.status === 'rejected' && info.isUsingOverage !== true,
});

/** When to try again: at the reset, or in a while if the limit is still there after it. */
const retryAt = ({ resetsAt }: PlanUsage): string =>
  Date.parse(resetsAt) > Date.now() ? resetsAt : new Date(Date.now() + MINUTE_MS).toISOString();

/** What a session tells of the owner's plan. Each one says so early on. */
export const createPlanWatch = () => {
  let usage: PlanUsage | null = null;
  return {
    heard: (message: SDKMessage): readonly StepReport[] => {
      if (message.type !== 'rate_limit_event') return [];
      const { rate_limit_info: info } = message;
      if (info.resetsAt === undefined) return [];
      usage = usageOf(info, info.resetsAt);
      return [{ type: 'plan', usage }];
    },
    /** The end of a run that ran into the plan's limit. Null for any other. */
    limitAt: (end: SDKResultMessage): StepEvent | null =>
      end.is_error && usage?.isReached === true ? { type: 'limited', until: retryAt(usage) } : null,
  };
};
