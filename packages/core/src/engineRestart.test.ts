import { describe, expect, it, vi } from 'vitest';

import { all, INPUTS, setup, TEMPLATE } from './engineFixture';
import { fakeExecutors } from './fakeExecutors';

const HAPPY = ['spec', 'build', 'checks', 'review', 'evaluate', 'open_pr', 'watch_ci', 'done'];

/** A Leo that never gets past checks. */
const stuckInChecks = () => {
  const leo = setup();
  const runs = vi.fn();
  const engine = leo.engine(
    all(async function* ({ job, step }) {
      runs(job.currentStep);
      if (job.currentStep === 'checks') await new Promise(() => undefined);
      yield { type: 'ended', outcome: step.definition.outcomes[0] ?? '' };
    }),
  );
  engine.startJob(TEMPLATE, INPUTS);
  return { leo, engine, runs };
};

/** Executors that go on until they are cut short. */
const endless = () =>
  all(async function* ({ signal }) {
    yield await Promise.resolve({ type: 'output' as const, text: 'Working' });
    await new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        reject(new Error('Cut short'));
      });
    });
  });

describe('close', () => {
  it('ends the steps that run, and leaves their jobs to carry on', async () => {
    const leo = setup();
    // The second job waits for the first one's slot.
    const engine = leo.engine(endless(), { agentSlots: 1 });
    for (const inputs of [INPUTS, INPUTS]) engine.startJob(TEMPLATE, inputs);
    await vi.waitFor(() => expect(leo.log.eventsOf('1')).toHaveLength(3));
    const before = leo.log.eventsSince(0);

    await engine.close();
    expect(leo.log.eventsSince(0)).toEqual(before);
    expect(leo.job('1')).toMatchObject({ status: 'running', currentStep: 'spec' });

    const next = leo.engine(fakeExecutors());
    next.carryOn();
    await next.idle();
    expect([leo.path('1'), leo.path('2')]).toEqual([HAPPY, HAPPY]);
  });
});

describe('resume', () => {
  it('runs a step again that had started but not ended', async () => {
    const { leo } = stuckInChecks();
    await vi.waitFor(() => expect(leo.job().currentStep).toBe('checks'));

    const next = leo.engine(fakeExecutors());
    next.carryOn();
    await next.idle();
    expect(leo.path()).toEqual(HAPPY);
    expect(leo.job().rounds).toMatchObject({ checks: 1 });
  });

  it('takes the same path wherever Leo stopped', async () => {
    const script = { checks: ['fail'], evaluate: ['sensitive'], your_review: ['changes'] };
    const whole = setup();
    const engine = whole.engine(fakeExecutors(script));
    engine.startJob(TEMPLATE, INPUTS);
    await engine.idle();
    const events = whole.log.eventsOf('1');
    expect(whole.job().status).toBe('done');

    for (let stop = 1; stop <= events.length; stop++) {
      const leo = setup();
      for (const event of events.slice(0, stop)) leo.log.append(event);
      const next = leo.engine(fakeExecutors(script));
      next.carryOn();
      await next.idle();
      expect(leo.path(), `stopped after event ${stop}`).toEqual(whole.path());
    }
  });

  it('leaves a job alone that this engine is running', async () => {
    const { leo, engine, runs } = stuckInChecks();
    await vi.waitFor(() => expect(leo.job().currentStep).toBe('checks'));
    engine.carryOn();
    await new Promise((resolve) => setImmediate(resolve));
    expect(runs.mock.calls.flat()).toEqual(['spec', 'build', 'checks']);
  });

  it('leaves a waiting job waiting, and what it asks open', async () => {
    const leo = setup();
    const first = leo.engine(fakeExecutors({ evaluate: ['sensitive'], your_review: [null] }));
    first.startJob(TEMPLATE, INPUTS);
    await first.idle();
    const items = first.inbox();

    const next = leo.engine(fakeExecutors({ your_review: [null] }));
    next.carryOn();
    await next.idle();
    expect(leo.job()).toMatchObject({ status: 'waiting', currentStep: 'your_review' });
    expect(next.inbox()).toEqual(items);

    next.resolve(items[0]?.id ?? '', { choice: 'approve' });
    await next.idle();
    expect(leo.job()).toMatchObject({ status: 'done', rounds: { your_review: 1 } });
  });

  it('gives a step its answer again when Leo stopped before the step ended', async () => {
    const leo = setup();
    const script = { evaluate: ['sensitive'], your_review: [null] };
    const first = leo.engine(fakeExecutors(script));
    first.startJob(TEMPLATE, INPUTS);
    await first.idle();
    leo.log.append({ jobId: '1', type: 'answered', answer: { choice: 'approve' } });

    const next = leo.engine(fakeExecutors(script));
    next.carryOn();
    await next.idle();
    expect(leo.path().slice(-4)).toEqual(['your_review', 'open_pr', 'watch_ci', 'done']);
  });

  it('adds nothing to a job that is over', async () => {
    const leo = setup();
    const engine = leo.engine(fakeExecutors());
    engine.startJob(TEMPLATE, INPUTS);
    await engine.idle();
    const events = leo.log.eventsSince(0);
    engine.carryOn();
    await engine.idle();
    expect(leo.log.eventsSince(0)).toEqual(events);
  });
});
