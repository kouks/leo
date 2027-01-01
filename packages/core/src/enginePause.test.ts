import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { all, INPUTS, setup, TEMPLATE } from './engineFixture';
import type { StepContext } from './executor';
import { fakeExecutors } from './fakeExecutors';
import type { PauseReason } from './job';

const MINUTE_MS = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const minutes = (count: number) => vi.advanceTimersByTimeAsync(count * MINUTE_MS);

/** Steps that run until they are cut short, and then take a minute to end. */
const stubborn = () => {
  const contexts: StepContext[] = [];
  const running: string[] = [];
  const executors = all(async function* (context) {
    const { job, signal } = context;
    contexts.push(context);
    running.push(job.id);
    yield { type: 'session', id: `${job.id}-${contexts.length}` };
    await new Promise((resolve) => {
      signal.addEventListener('abort', resolve);
    });
    await new Promise((resolve) => setTimeout(resolve, MINUTE_MS));
    running.splice(running.indexOf(job.id), 1);
    yield { type: 'output', text: 'Too late' };
  });
  return { contexts, running, executors };
};

/** Jobs in their first step, which is an agent's. */
const start = async (count = 1, agentSlots = 3) => {
  const leo = setup(() => new Date());
  const steps = stubborn();
  const engine = leo.engine(steps.executors, { agentSlots });
  for (let job = 0; job < count; job += 1) engine.startJob(TEMPLATE, INPUTS);
  await minutes(0);
  return { leo, engine, ...steps };
};

const typesOf = ({ leo }: Awaited<ReturnType<typeof start>>, id = '1') =>
  leo.log.eventsOf(id).map(({ type }) => type);

describe('a pause', () => {
  it.each<['pause' | 'interrupt', PauseReason]>([
    ['pause', 'owner'],
    ['interrupt', 'interrupt'],
  ])('(%s) ends the agent, and keeps the job where it is', async (control, reason) => {
    const play = await start();
    play.engine[control]('1');
    const paused = { status: 'paused', reason, currentStep: 'spec', session: '1-1' };
    expect(play.leo.job()).toMatchObject({ ...paused, outcome: null, rounds: { spec: 1 } });
    await minutes(600);
    await play.engine.idle();
    expect(play.running).toEqual([]);
    expect(typesOf(play)).toEqual(['started', 'step_started', 'step_event', 'paused']);
  });

  it('gives the slot to the next job, and gets in line again after it', async () => {
    const { leo, engine, running } = await start(3, 1);
    engine.pause('1');
    await minutes(1);
    expect(running).toEqual(['2']);
    engine.resume('1');
    await minutes(0);
    expect(engine.queue()).toEqual(['3', '1']);
    expect(leo.job('1')).toMatchObject({ status: 'running', queued: true });
  });

  it('takes a job out of the queue', async () => {
    const { leo, engine } = await start(2, 1);
    engine.pause('2');
    await minutes(0);
    expect(engine.queue()).toEqual([]);
    expect(leo.job('2')).toMatchObject({ status: 'paused', queued: false });
    engine.resume('2');
    await minutes(0);
    expect(engine.queue()).toEqual(['2']);
  });

  it('is not time at work', async () => {
    const { leo, engine } = await start();
    await minutes(20);
    engine.pause('1');
    await minutes(600);
    engine.message('1', 'Smaller');
    await minutes(600);
    engine.resume('1');
    await minutes(10);
    expect(leo.job().status).toBe('running');
    // The step is out of time now, and ends a minute later.
    await minutes(1);
    expect(leo.job()).toMatchObject({ status: 'failed', reason: 'timeout' });
  });

  it('outlasts Leo', async () => {
    const { leo, engine } = await start();
    engine.pause('1');
    await minutes(1);
    await engine.close();
    const next = leo.engine(fakeExecutors());
    next.carryOn();
    await next.idle();
    expect(leo.job()).toMatchObject({ status: 'paused', reason: 'owner' });
    next.resume('1');
    await next.idle();
    expect(leo.job().status).toBe('done');
  });
});

describe('a job that is resumed', () => {
  it('goes on with its session, and with what the owner said in the meantime', async () => {
    const { engine, contexts } = await start();
    engine.interrupt('1');
    engine.message('1', 'Smaller');
    await minutes(1);
    engine.message('1', 'And faster');
    engine.resume('1');
    await minutes(0);
    const [, again] = contexts;
    expect(again).toMatchObject({ round: 1, job: { session: '1-1', status: 'running' } });
    expect(again?.job.messages.map(({ text }) => text)).toEqual(['Smaller', 'And faster']);
  });

  it('waits for the last run to end', async () => {
    const { leo, engine, contexts, running } = await start();
    engine.pause('1');
    engine.resume('1');
    await minutes(0);
    expect([contexts.length, running]).toEqual([1, ['1']]);
    engine.pause('1');
    engine.resume('1');
    await minutes(1);
    expect([contexts.length, running]).toEqual([2, ['1']]);
    expect(leo.job()).toMatchObject({ status: 'running', session: '1-2' });
  });

  it('runs a script again, in the same round', async () => {
    const leo = setup();
    const fake = fakeExecutors();
    const script = stubborn();
    const engine = leo.engine({ ...fake, script: script.executors.script });
    engine.startJob(TEMPLATE, INPUTS);
    await minutes(0);
    expect(() => {
      engine.interrupt('1');
    }).toThrow('Cannot interrupt job 1: No agent is at work');
    engine.pause('1');
    await minutes(1);
    engine.resume('1');
    await minutes(0);
    expect(script.contexts.map(({ round }) => round)).toEqual([1, 1]);
    expect(leo.path()).toEqual(['spec', 'build', 'checks', 'running']);
  });
});

it('only a job that runs is paused, and only a paused one resumed', async () => {
  const leo = setup();
  const engine = leo.engine(fakeExecutors({ spec: [null] }));
  engine.startJob(TEMPLATE, INPUTS);
  await engine.idle();
  const before = leo.log.eventsSince(0);
  const waits = 'job 1: The job waits for your answer';
  expect(() => {
    engine.pause('1');
  }).toThrow(`Cannot pause ${waits}`);
  expect(() => {
    engine.resume('1');
  }).toThrow(`Cannot resume ${waits}`);
  expect(leo.log.eventsSince(0)).toEqual(before);
});
