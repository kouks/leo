import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INIT, message, result, reviewContext, runAgent, says } from './agentFixture';

const MINUTE_MS = 60_000;
const NOW = Date.parse('2026-01-05T12:00:00.000Z');
const RESET = '2026-01-05T14:10:00.000Z';

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

/** What Claude Code says of the plan, as recorded from a session. */
const rateLimit = (info: Readonly<Record<string, unknown>> = {}) =>
  message({
    type: 'rate_limit_event',
    session_id: 'abc',
    rate_limit_info: {
      status: 'allowed',
      resetsAt: Date.parse(RESET) / 1000,
      rateLimitType: 'five_hour',
      overageStatus: 'rejected',
      isUsingOverage: false,
      unifiedWindows: {
        five_hour: { utilization: 0.62, resetsAt: Date.parse(RESET) / 1000, status: 'allowed' },
        seven_day_opus: { status: 'allowed' },
        seven_day: { utilization: 0.4, resetsAt: 1798913688, status: 'allowed' },
      },
      ...info,
    },
  });
const reached = (info = {}) =>
  rateLimit({ status: 'rejected', unifiedWindows: { five_hour: { utilization: 1 } }, ...info });

/** Claude Code's own words at the limit, and its end. */
const TEXT = "You've hit your 5-hour limit";
const ERROR = message({
  type: 'assistant',
  session_id: 'abc',
  error: 'rate_limit',
  message: { model: '<synthetic>', content: [{ type: 'text', text: TEXT }] },
});
const LIMITED = result({ is_error: true, result: TEXT, terminal_reason: 'api_error' });
const DONE = result({ structured_output: { outcome: 'ok', summary: 'Fine' } });

const eventsOf = async (...messages: Parameters<typeof runAgent>[1] & readonly unknown[]) =>
  (await runAgent(await reviewContext(), messages)).events.map(({ event }) => event);

const plan = (used: number | null, isReached = false) => ({
  type: 'plan',
  usage: { used, resetsAt: RESET, isReached },
});

describe('what a session says of the plan', () => {
  it('goes on to the engine', async () => {
    const events = await eventsOf(INIT, rateLimit(), says(), DONE);
    expect(events.map(({ type }) => type)).toEqual(['plan', 'session', 'usage', 'ended']);
    expect(events[0]).toEqual(plan(0.62));
  });

  it.each([
    ['another limit', { rateLimitType: 'seven_day' }, 0.4],
    ['a limit without a share', { rateLimitType: 'seven_day_opus' }, null],
    ['no limit by name', { rateLimitType: undefined }, null],
    ['no shares at all', { unifiedWindows: undefined }, null],
    ['shares in another form', { unifiedWindows: { five_hour: '62%' } }, null],
  ])('has no invented share (%s)', async (_what, info, used) => {
    expect((await eventsOf(INIT, rateLimit(info), says(), DONE))[0]).toEqual(plan(used));
  });

  it('is nothing without a reset', async () => {
    const events = await eventsOf(INIT, rateLimit({ resetsAt: undefined }), says(), DONE);
    expect(events.map(({ type }) => type)).toEqual(['session', 'usage', 'ended']);
  });
});

describe('at the usage limit', () => {
  it('the run is over until the reset, and the error is not the agent speaking', async () => {
    const events = await eventsOf(INIT, reached(), ERROR, LIMITED);
    expect(events).toEqual([
      plan(1, true),
      { type: 'usage', session: 'abc', tokens: 603 },
      { type: 'limited', until: RESET },
    ]);
  });

  it('a session that was under way is kept', async () => {
    const events = await eventsOf(INIT, rateLimit(), says(), reached(), ERROR, LIMITED);
    expect(events.map(({ type }) => type)).toEqual(['plan', 'session', 'plan', 'usage', 'limited']);
  });

  it('waits a while when the reset has passed and the limit is still there', async () => {
    const resetsAt = NOW / 1000 - 5;
    const events = await eventsOf(INIT, reached({ resetsAt }), ERROR, LIMITED);
    const until = new Date(Date.now() + MINUTE_MS).toISOString();
    expect(events.at(-1)).toEqual({ type: 'limited', until });
  });

  it.each([
    ['nobody knows when it resets', [reached({ resetsAt: undefined }), ERROR, LIMITED]],
    ['the error is another one', [rateLimit(), ERROR, LIMITED]],
    ['the owner pays for more', [reached({ isUsingOverage: true }), ERROR, LIMITED]],
  ])('fails as ever when %s', async (_why, messages) => {
    await expect(eventsOf(INIT, ...messages)).rejects.toThrow(TEXT);
  });

  it('an agent that got its work done all the same has done it', async () => {
    const events = await eventsOf(INIT, says(), reached(), DONE);
    expect(events.at(-1)).toMatchObject({ type: 'ended', outcome: 'ok' });
  });
});
