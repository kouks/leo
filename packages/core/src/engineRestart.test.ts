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

describe('resume', () => {
  it('runs a step again that had started but not ended', async () => {
    const { leo } = stuckInChecks();
    await vi.waitFor(() => expect(leo.job().currentStep).toBe('checks'));

    const next = leo.engine(fakeExecutors());
    next.resume();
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
    const events = whole.log.eventsOf('job-1');
    expect(whole.job().status).toBe('done');

    for (let stop = 1; stop <= events.length; stop++) {
      const leo = setup();
      for (const event of events.slice(0, stop)) leo.log.append(event);
      const next = leo.engine(fakeExecutors(script));
      next.resume();
      await next.idle();
      expect(leo.path(), `stopped after event ${stop}`).toEqual(whole.path());
    }
  });

  it('leaves a job alone that this engine is running', async () => {
    const { leo, engine, runs } = stuckInChecks();
    await vi.waitFor(() => expect(leo.job().currentStep).toBe('checks'));
    engine.resume();
    await new Promise((resolve) => setImmediate(resolve));
    expect(runs.mock.calls.flat()).toEqual(['spec', 'build', 'checks']);
  });

  it('leaves a waiting job waiting, and runs its step again once it may go on', async () => {
    const leo = setup();
    const first = leo.engine(fakeExecutors({ evaluate: ['sensitive'], your_review: [null] }));
    first.startJob(TEMPLATE, INPUTS);
    await first.idle();

    const next = leo.engine(fakeExecutors());
    next.resume();
    await next.idle();
    expect(leo.job()).toMatchObject({ status: 'waiting', currentStep: 'your_review' });

    leo.log.append({ jobId: 'job-1', type: 'resumed' });
    next.resume();
    await next.idle();
    expect(leo.job()).toMatchObject({ status: 'done', rounds: { your_review: 1 } });
  });

  it('adds nothing to a job that is over', async () => {
    const leo = setup();
    const engine = leo.engine(fakeExecutors());
    engine.startJob(TEMPLATE, INPUTS);
    await engine.idle();
    const events = leo.log.eventsSince(0);
    engine.resume();
    await engine.idle();
    expect(leo.log.eventsSince(0)).toEqual(events);
  });
});
