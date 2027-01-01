import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INPUTS, setup, TEMPLATE } from './engineFixture';
import type { StepExecutor } from './executor';
import { fakeExecutors } from './fakeExecutors';
import type { Template } from './template';

const MINUTE_MS = 60_000;
/** When the plan's limit resets: ten minutes after the tests begin. */
const RESET = new Date(10 * MINUTE_MS).toISOString();

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
});
afterEach(() => {
  vi.useRealTimers();
});

const minutes = (count: number) => vi.advanceTimersByTimeAsync(count * MINUTE_MS);

type Agent = { readonly run: string; readonly says: (word: 'limited' | 'ok') => void };

/** Agents that work until they are told how it ends. The other steps end at once. */
const agents = (until = () => RESET) => {
  const running: Agent[] = [];
  const agent: StepExecutor = {
    async *run({ job, signal, step }) {
      yield { type: 'session', id: `session ${job.id}` };
      const word = await new Promise<string>((resolve, reject) => {
        running.push({ run: `${job.id} ${step.id}`, says: resolve });
        signal.addEventListener('abort', () => {
          reject(signal.reason as Error);
        });
      });
      yield word === 'limited'
        ? { type: 'limited', until: until() }
        : { type: 'ended', outcome: 'ok' };
    },
  };
  return {
    executors: { ...fakeExecutors(), agent },
    /** Every agent that was started, in order. */
    started: () => running.map(({ run }) => run),
    /** The last agent of a job has a last word. */
    end: async (jobId: string, word: 'limited' | 'ok') => {
      running.findLast(({ run }) => run.startsWith(`${jobId} `))?.says(word);
      await minutes(0);
    },
  };
};

const start = async (count: number, agentSlots = 3, until?: () => string) => {
  const leo = setup(() => new Date());
  const play = agents(until);
  const engine = leo.engine(play.executors, { agentSlots });
  for (let job = 0; job < count; job += 1) engine.startJob(TEMPLATE, INPUTS);
  await minutes(0);
  return { leo, engine, ...play };
};

describe('an agent that reaches the usage limit', () => {
  it('pauses its job, which goes on with its session at the reset', async () => {
    const { leo, started, end } = await start(1);
    await end('1', 'limited');
    const paused = { status: 'paused', reason: 'usage_limit', currentStep: 'spec', outcome: null };
    expect(leo.job()).toMatchObject(paused);
    expect(leo.log.eventsOf('1').at(-1)).toMatchObject({ type: 'paused', until: RESET });

    await minutes(9.9);
    expect(leo.job()).toMatchObject(paused);
    await minutes(0.1);
    expect(leo.job()).toMatchObject({
      status: 'running',
      session: 'session 1',
      rounds: { spec: 1 },
    });
    expect(started()).toEqual(['1 spec', '1 spec']);
  });

  it('leaves the others to their work, and starts no more until the reset', async () => {
    const { leo, engine, started, end } = await start(4, 3);
    await end('1', 'limited');
    expect(started()).toEqual(['1 spec', '2 spec', '3 spec']);
    // Its next step is an agent's too.
    await end('2', 'ok');
    engine.startJob(TEMPLATE, INPUTS);
    await end('3', 'limited');
    await minutes(9);
    expect(started()).toHaveLength(3);
    expect(engine.queue()).toEqual(['4', '2', '5']);

    await minutes(1);
    expect(started().slice(3)).toEqual(['4 spec', '2 build', '5 spec']);
    // In the order that they were paused, behind those who were in line.
    expect(engine.queue()).toEqual(['1', '3']);
    expect(leo.job('1')).toMatchObject({ status: 'running', queued: true });
  });

  it('does not hold up the steps that need no agent', async () => {
    const { leo, engine, end } = await start(1);
    await end('1', 'limited');
    const { evaluate, your_review, open_pr, watch_ci, checks } = TEMPLATE.steps;
    const first = { ...checks, next: { pass: 'evaluate' } };
    const steps = { checks: first, evaluate, your_review, open_pr, watch_ci };
    engine.startJob({ ...TEMPLATE, steps: steps as Template['steps'] }, INPUTS);
    await minutes(0);
    expect(leo.job('2').status).not.toBe('running');
    expect(leo.path('2')).toContain('evaluate');
  });

  it('waits for the last reset that it heard of', async () => {
    const resets = [RESET, new Date(20 * MINUTE_MS).toISOString(), RESET];
    const { leo, end } = await start(3, 3, () => resets.shift() ?? '');
    await end('1', 'limited');
    await end('2', 'limited');
    await end('3', 'limited');
    await minutes(19);
    expect(['1', '2', '3'].map((id) => leo.job(id).status)).toEqual(['paused', 'paused', 'paused']);
    await minutes(1);
    expect(['1', '2', '3'].map((id) => leo.job(id).status)).toEqual([
      'running',
      'running',
      'running',
    ]);
  });

  it('can reach it again after the reset', async () => {
    const resets = [RESET, new Date(30 * MINUTE_MS).toISOString()];
    const { leo, started, end } = await start(1, 3, () => resets.shift() ?? '');
    await end('1', 'limited');
    await minutes(10);
    await end('1', 'limited');
    await minutes(19);
    expect(leo.job()).toMatchObject({ status: 'paused', reason: 'usage_limit' });
    await minutes(1);
    expect(started()).toHaveLength(3);
  });
});

describe('at the reset', () => {
  it('a job that the owner paused stays paused', async () => {
    const { leo, engine, started, end } = await start(3);
    engine.pause('1');
    engine.interrupt('2');
    await end('3', 'limited');
    await minutes(20);
    expect(['1', '2', '3'].map((id) => leo.job(id).status)).toEqual([
      'paused',
      'paused',
      'running',
    ]);
    expect(started()).toHaveLength(4);
  });

  it('a job that was stopped stays stopped', async () => {
    const { leo, engine, started, end } = await start(1);
    await end('1', 'limited');
    engine.stop('1');
    await minutes(60);
    expect(leo.job().status).toBe('stopped');
    expect(started()).toHaveLength(1);
  });

  it('a job that the owner resumed early is in line, and starts once', async () => {
    const { engine, started, end } = await start(1);
    await end('1', 'limited');
    engine.resume('1');
    await minutes(9);
    expect([engine.queue(), started().length]).toEqual([['1'], 1]);
    await minutes(1);
    expect([engine.queue(), started().length]).toEqual([[], 2]);
  });
});

describe('after a restart', () => {
  const restart = async (play: Awaited<ReturnType<typeof start>>) => {
    const again = agents();
    const next = play.leo.engine(again.executors);
    next.carryOn();
    await minutes(0);
    return { ...again, engine: next };
  };

  it('Leo still waits for the same reset', async () => {
    const play = await start(2);
    await play.end('1', 'limited');
    await minutes(4);
    await play.engine.close();
    const next = await restart(play);
    // The second job was at work when Leo stopped.
    expect([next.started(), next.engine.queue()]).toEqual([[], ['2']]);
    expect(play.leo.job('1').status).toBe('paused');
    await minutes(5.9);
    expect(next.started()).toEqual([]);
    await minutes(0.1);
    expect(next.started()).toEqual(['2 spec', '1 spec']);
  });

  it('the jobs go on at once if the reset has passed', async () => {
    const play = await start(1);
    await play.end('1', 'limited');
    await play.engine.close();
    await minutes(60);
    expect(play.leo.job().status).toBe('paused');
    const next = await restart(play);
    expect(next.started()).toEqual(['1 spec']);
  });
});

it('the reset is not missed while the computer sleeps', async () => {
  const { started, end } = await start(1);
  await end('1', 'limited');
  // The clock goes on, and the timers do not.
  vi.setSystemTime(60 * MINUTE_MS);
  await minutes(1);
  expect(started()).toHaveLength(2);
});
