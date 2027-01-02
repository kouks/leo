import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { all, ASK, INPUTS, setup, TEMPLATE } from './engineFixture';
import type { StepContext } from './executor';
import { fakeExecutors } from './fakeExecutors';

const MINUTE_MS = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const sleep = (count: number) => new Promise((resolve) => setTimeout(resolve, count * MINUTE_MS));
const startLeo = () => setup(() => new Date());

/** Rejects once the step is cut short. */
const cut = ({ signal }: StepContext) =>
  new Promise<never>((_resolve, reject) => {
    signal.addEventListener('abort', () => {
      reject(new Error('Cut short'));
    });
  });

/** Steps that speak every ten minutes, and never end by themselves. `ended` has those that were cut. */
const endless = () => {
  const ended: string[] = [];
  const executors = all(async function* (context) {
    try {
      for (;;) {
        const pause = sleep(10);
        await Promise.race([pause, cut(context)]);
        yield { type: 'output', text: 'Working' };
      }
    } finally {
      ended.push(context.job.id);
    }
  });
  return { executors, ended };
};

const minutes = (count: number) => vi.advanceTimersByTimeAsync(count * MINUTE_MS);

describe('stop', () => {
  it('ends the step that runs, and the job for good', async () => {
    const leo = startLeo();
    const { executors, ended } = endless();
    const engine = leo.engine(executors);
    engine.startJob(TEMPLATE, INPUTS);
    await minutes(1);
    engine.stop('1');
    expect(leo.job().status).toBe('stopped');
    expect(ended).toEqual([]);
    await engine.ended('1');
    expect(ended).toEqual(['1']);

    const events = leo.log.eventsSince(0);
    engine.stop('1');
    engine.carryOn();
    await minutes(60);
    expect(leo.log.eventsSince(0)).toEqual(events);
  });

  it('takes a job out of the queue, and the next one gets the slot', async () => {
    const leo = startLeo();
    const engine = leo.engine(endless().executors, { agentSlots: 1 });
    for (let job = 0; job < 3; job += 1) engine.startJob(TEMPLATE, INPUTS);
    engine.stop('2');
    await minutes(0);
    expect(engine.queue()).toEqual(['3']);
    engine.stop('1');
    await minutes(1);
    expect(engine.queue()).toEqual([]);
    expect(leo.job('2').status).toBe('stopped');
    expect(leo.job('3')).toMatchObject({ status: 'running', queued: false });
    engine.stop('3');
    await engine.idle();
  });

  it('closes what a waiting job asks, and leaves a finished one alone', async () => {
    const leo = startLeo();
    const engine = leo.engine(fakeExecutors({ spec: [null] }));
    engine.startJob(TEMPLATE, INPUTS);
    await engine.idle();
    expect(leo.job().status).toBe('waiting');
    const [item] = engine.inbox();
    engine.stop('1');
    expect(leo.job()).toMatchObject({ status: 'stopped', reason: null, ask: null });
    expect(engine.inbox()).toEqual([]);
    expect(() => {
      engine.resolve(item?.id ?? '', { choice: 'Yes' });
    }).toThrow('waits for an answer');

    const done = leo.engine(fakeExecutors());
    done.startJob(TEMPLATE, INPUTS);
    await done.idle();
    done.stop('2');
    expect(leo.job('2').status).toBe('done');
  });
});

describe('the time limit of a step', () => {
  const TIMED_OUT = { status: 'failed', reason: 'timeout', currentStep: 'spec' };

  it('fails the job, and ends the step', async () => {
    const leo = startLeo();
    const { executors, ended } = endless();
    const engine = leo.engine(executors);
    engine.startJob(TEMPLATE, INPUTS);
    await minutes(29);
    expect(leo.job().status).toBe('running');
    await minutes(1);
    expect(leo.job()).toMatchObject(TIMED_OUT);
    await engine.idle();
    expect(ended).toEqual(['1']);
  });

  it('counts for a step that ends all the same', async () => {
    const leo = startLeo();
    const late = all(async function* (context) {
      await Promise.allSettled([cut(context)]);
      yield { type: 'ended', outcome: 'ok' };
    });
    leo.engine(late).startJob(TEMPLATE, INPUTS);
    await minutes(30);
    expect(leo.job()).toMatchObject(TIMED_OUT);
  });

  it('starts over with each step', async () => {
    const leo = startLeo();
    const slow = all(async function* ({ step }) {
      await sleep(20);
      yield { type: 'ended', outcome: step.definition.outcomes[0] ?? '' };
    });
    leo.engine(slow).startJob(TEMPLATE, INPUTS);
    await minutes(7 * 20);
    expect(leo.job().status).toBe('done');
    // A timer that is left would keep Leo's process from ending.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('leaves out the time in the queue', async () => {
    const leo = startLeo();
    const engine = leo.engine(endless().executors, { agentSlots: 1 });
    engine.startJob(TEMPLATE, INPUTS);
    engine.startJob(TEMPLATE, INPUTS);
    await minutes(30);
    expect([leo.job('1').status, leo.job('2').status]).toEqual(['failed', 'running']);
    await minutes(29);
    expect(leo.job('2').status).toBe('running');
    await minutes(1);
    expect(leo.job('2')).toMatchObject(TIMED_OUT);
  });

  it('leaves out the time the step waited for the owner', async () => {
    const leo = startLeo();
    const asking = leo.engine(
      all(async function* () {
        await sleep(20);
        yield { type: 'waiting', ask: ASK };
      }),
    );
    asking.startJob(TEMPLATE, INPUTS);
    await minutes(20 + 600);
    await asking.close();
    const next = leo.engine(endless().executors);
    next.resolve(next.inbox()[0]?.id ?? '', { choice: 'yes' });
    await minutes(9);
    expect(leo.job().status).toBe('running');
    await minutes(1);
    expect(leo.job()).toMatchObject(TIMED_OUT);
  });

  it('goes on counting after a restart, and leaves out the time Leo was off', async () => {
    const leo = startLeo();
    /** Runs Leo for a while, and turns it off for ten hours. */
    const runFor = async (length: number) => {
      const engine = leo.engine(endless().executors);
      engine.carryOn();
      await minutes(length);
      await engine.close();
      await minutes(600);
    };
    const first = leo.engine(endless().executors);
    first.startJob(TEMPLATE, INPUTS);
    await minutes(12);
    await first.close();
    await minutes(600);
    // Ten of the twelve minutes are in the log, as the step spoke then.
    await runFor(10);
    expect(leo.job().status).toBe('running');
    await runFor(9);
    expect(leo.job().status).toBe('running');
    await runFor(10);
    expect(leo.job()).toMatchObject(TIMED_OUT);
  });
});
