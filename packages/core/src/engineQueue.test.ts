import { describe, expect, it } from 'vitest';

import { must } from './assert';
import { INPUTS, setup, TEMPLATE } from './engineFixture';
import type { StepExecutor } from './executor';
import { fakeExecutors, type FakeScript } from './fakeExecutors';
import type { Template } from './template';

/** Lets everything that can move, move. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

/** Executors whose agent steps run until they are let go. The other steps end at once. */
const gated = (script?: FakeScript) => {
  const started: string[] = [];
  const gates = new Map<string, (error?: Error) => void>();
  const fakes = fakeExecutors(script);
  const agent: StepExecutor = {
    async *run(context) {
      const run = `${context.job.id} ${context.step.id}`;
      started.push(run);
      const error = await new Promise<Error | undefined>((resolve) => gates.set(run, resolve));
      gates.delete(run);
      if (error) throw error;
      yield* fakes.agent.run(context);
    },
  };
  return {
    executors: { ...fakes, agent },
    /** Every agent step that was run, in order. */
    started,
    running: () => [...gates.keys()],
    /** Ends a step, or breaks it. */
    end: async (run: string, error?: Error) => {
      must(gates.get(run), `${run} is not running`)(error);
      await settle();
    },
  };
};

const startJobs = async (count: number, options?: { readonly agentSlots: number }) => {
  const leo = setup();
  const agents = gated();
  const engine = leo.engine(agents.executors, options);
  for (let job = 0; job < count; job++) engine.startJob(TEMPLATE, INPUTS);
  await settle();
  return { leo, agents, engine };
};

describe('agent slots', () => {
  it('run only so many agent steps at once, and the next when one ends', async () => {
    const { agents, engine } = await startJobs(4, { agentSlots: 2 });
    expect(agents.running()).toEqual(['1 spec', '2 spec']);
    expect(engine.queue()).toEqual(['3', '4']);

    await agents.end('2 spec');
    expect(agents.running()).toEqual(['1 spec', '3 spec']);
    expect(engine.queue()).toEqual(['4', '2']);

    await agents.end('1 spec');
    await agents.end('3 spec');
    expect(agents.started).toEqual(['1 spec', '2 spec', '3 spec', '4 spec', '2 build']);
  });

  it('tell a new job how many it would wait behind', async () => {
    const { agents, engine } = await startJobs(1, { agentSlots: 2 });
    expect(engine.ahead()).toBe(0);
    engine.startJob(TEMPLATE, INPUTS);
    await settle();
    expect(engine.ahead()).toBe(2);
    engine.startJob(TEMPLATE, INPUTS);
    await settle();
    expect(engine.ahead()).toBe(3);
    await agents.end('1 spec', new Error('boom'));
    await agents.end('2 spec', new Error('boom'));
    expect(engine.ahead()).toBe(0);
  });

  it('are three unless told otherwise', async () => {
    const { agents, engine } = await startJobs(4);
    expect(agents.running()).toHaveLength(3);
    expect(engine.queue()).toEqual(['4']);
  });

  it('come back when a step breaks', async () => {
    const { leo, agents, engine } = await startJobs(2, { agentSlots: 1 });
    await agents.end('1 spec', new Error('boom'));
    expect(leo.job('1').status).toBe('failed');
    expect(agents.running()).toEqual(['2 spec']);
    expect(engine.queue()).toEqual([]);
  });

  it('are not needed by the other types of step', async () => {
    const leo = setup();
    const agents = gated({ evaluate: ['sensitive'] });
    const engine = leo.engine(agents.executors, { agentSlots: 1 });
    engine.startJob(TEMPLATE, INPUTS);
    const { evaluate, your_review, open_pr, watch_ci, checks } = TEMPLATE.steps;
    const first = { use: must(checks, 'checks').use, next: { pass: 'evaluate' } };
    const steps = { checks: first, evaluate, your_review, open_pr, watch_ci };
    engine.startJob({ ...TEMPLATE, steps: steps as Template['steps'] }, INPUTS);
    await settle();
    expect(agents.running()).toEqual(['1 spec']);
    expect(leo.path('2')).toEqual([...Object.keys(steps), 'done']);
  });

  it('come back when a step has to wait for the owner, whose answer gets in line', async () => {
    const leo = setup();
    const agents = gated({ spec: [null] });
    const engine = leo.engine(agents.executors, { agentSlots: 1 });
    engine.startJob(TEMPLATE, INPUTS);
    engine.startJob(TEMPLATE, INPUTS);
    await settle();
    await agents.end('1 spec');
    expect(leo.job('1').status).toBe('waiting');
    expect(agents.running()).toEqual(['2 spec']);

    engine.resolve(engine.inbox()[0]?.id ?? '', { choice: 'Yes' });
    await settle();
    expect(leo.job('1')).toMatchObject({ status: 'running', queued: true });
    expect(agents.running()).toEqual(['2 spec']);
    await agents.end('2 spec');
    expect(agents.running()).toEqual(['1 spec']);
  });

  it('let every job finish', async () => {
    const leo = setup();
    const engine = leo.engine(fakeExecutors({ checks: ['fail'] }), { agentSlots: 1 });
    const ids = [1, 2, 3].map(() => engine.startJob(TEMPLATE, INPUTS));
    await engine.idle();
    expect(ids.map((id) => leo.job(id).status)).toEqual(['done', 'done', 'done']);
    expect(engine.queue()).toEqual([]);
  });
});

describe('a queued job', () => {
  it('is running, in the step it waits for, and marked as queued', async () => {
    const { leo, agents } = await startJobs(2, { agentSlots: 1 });
    const queued = { status: 'running', currentStep: 'spec', queued: true, rounds: { spec: 1 } };
    expect(leo.job('2')).toMatchObject(queued);
    await agents.end('1 spec');
    expect(leo.job('2')).toMatchObject({ ...queued, queued: false });
    expect(leo.log.eventsOf('2').map(({ type }) => type)).toEqual([
      'started',
      'step_started',
      'step_queued',
      'slot_taken',
    ]);
  });
});

describe('after a restart', () => {
  it('the queue is as it was, behind the steps that were running', async () => {
    const { leo, agents, engine } = await startJobs(4, { agentSlots: 2 });
    await agents.end('1 spec');
    expect(agents.running()).toEqual(['2 spec', '3 spec']);
    expect(engine.queue()).toEqual(['4', '1']);
    const events = leo.log.eventsSince(0).length;

    const again = gated();
    const next = leo.engine(again.executors, { agentSlots: 2 });
    next.carryOn();
    await settle();
    expect(again.running()).toEqual(['2 spec', '3 spec']);
    expect(next.queue()).toEqual(['4', '1']);
    // All that is new is that two steps began again.
    const news = leo.log.eventsSince(0).slice(events);
    expect(news.map(({ type, jobId }) => [type, jobId])).toEqual([
      ['step_restarted', '2'],
      ['step_restarted', '3'],
    ]);

    await again.end('3 spec');
    await again.end('2 spec');
    expect(again.started.slice(2)).toEqual(['4 spec', '1 build']);
  });

  it('a queued job takes a slot that is free', async () => {
    const { leo } = await startJobs(2, { agentSlots: 1 });
    const again = gated();
    const next = leo.engine(again.executors, { agentSlots: 2 });
    next.carryOn();
    await settle();
    expect(again.running()).toEqual(['1 spec', '2 spec']);
    expect(leo.job('2').queued).toBe(false);
  });
});
