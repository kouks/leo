import type { JobDetail } from '@leo/core/api';
import type { PlanUsage } from '@leo/core/executor';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { startApi } from './apiFixture';
import { createJobBoard } from './jobBoard';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  await api.close();
});

const HOUR_MS = 3_600_000;
const usageOf = (used: number, hours: number): PlanUsage => ({
  used,
  resetsAt: new Date(Date.now() + hours * HOUR_MS).toISOString(),
  isReached: false,
});
/** A job whose agent is told these. It waits for the owner then. */
const told = (...usages: readonly PlanUsage[]) =>
  api.run({ spec: [null] }, { said: usages.map((usage) => ({ type: 'plan', usage })) });
const planNow = () => api.get<PlanUsage | null>('/api/usage');

it('is what the last agent was told of the plan', async () => {
  expect(await planNow()).toBeNull();
  const [first, second, third] = [usageOf(0.4, 1), usageOf(0.5, 1), usageOf(0.6, 1)];
  await told(first, second);
  expect(await planNow()).toEqual(second);
  await told(third);
  await api.run({});
  expect(await planNow()).toEqual(third);
});

it('is unknown again after the reset', async () => {
  await told(usageOf(0.4, -1));
  expect(await planNow()).toBeNull();
});

it('comes with the message for the event, and is no news in the activity', async () => {
  const board = createJobBoard(api.log);
  const listener = vi.fn();
  board.subscribe(listener);
  const usage = usageOf(0.4, 1);
  const id = await told(usage);
  const plans = board.since(0).map(({ plan }) => plan);
  expect(plans.filter((plan) => plan !== null)).toEqual([usage]);
  expect(listener.mock.calls.map(([message]) => (message as { plan: unknown }).plan)).toEqual(
    plans,
  );
  const { activity } = await api.get<JobDetail>(`/api/jobs/${id}`);
  expect(activity).toHaveLength(2);
});

it('says when a job goes on that the limit paused', async () => {
  const id = await api.run({ spec: [null] });
  api.log.append({ jobId: id, type: 'answered', answer: { choice: 'Yes' } });
  const at = (days: number): string => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(14, 10, 0, 0);
    return date.toISOString();
  };
  for (const until of [at(0), at(3)]) {
    api.log.append({ jobId: id, type: 'paused', reason: 'usage_limit', until });
    api.log.append({ jobId: id, type: 'resumed' });
  }
  const { activity } = await api.get<JobDetail>(`/api/jobs/${id}`);
  const day = new Date(at(3)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  expect(activity.filter(({ text }) => text.startsWith('Paused')).map(({ text }) => text)).toEqual([
    `Paused: usage limit, resumes ${day}, 14:10`,
    'Paused: usage limit, resumes 14:10',
  ]);
});
