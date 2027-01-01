import { describe, expect, it } from 'vitest';

import { all, INPUTS, setup, TEMPLATE } from './engineFixture';
import type { StepContext } from './executor';
import { fakeExecutors, type FakeScript } from './fakeExecutors';
import { FAKE_SCENARIOS } from './fakeScenarios';

const runScript = async (script: FakeScript) => {
  const leo = setup();
  const engine = leo.engine(fakeExecutors(script));
  engine.startJob(TEMPLATE, INPUTS);
  await engine.idle();
  return leo;
};

const TO_CHECKS = ['spec', 'build', 'checks'];
const TO_REVIEW = [...TO_CHECKS, 'review'];
const TO_EVALUATE = [...TO_REVIEW, 'evaluate'];
const SHIP = ['open_pr', 'watch_ci'];
/** From a send-back to the end. */
const AGAIN = [...TO_EVALUATE.slice(1), ...SHIP, 'done'];

describe('a job', () => {
  it.each<[string, FakeScript, string[]]>([
    ['runs to done', {}, [...TO_EVALUATE, ...SHIP, 'done']],
    [
      'goes back to build when checks fail',
      FAKE_SCENARIOS['checks-fail'],
      [...TO_CHECKS, ...AGAIN],
    ],
    ['goes back on review changes', FAKE_SCENARIOS['review-changes'], [...TO_REVIEW, ...AGAIN]],
    [
      'goes back when the owner asks for changes',
      { evaluate: ['sensitive'], your_review: ['changes'] },
      [...TO_EVALUATE, 'your_review', ...AGAIN],
    ],
    ['goes back when CI fails', FAKE_SCENARIOS['ci-fail'], [...TO_EVALUATE, ...SHIP, ...AGAIN]],
    [
      'opens the pull request when the owner approves',
      FAKE_SCENARIOS.happy,
      [...TO_EVALUATE, 'your_review', ...SHIP, 'done'],
    ],
    [
      'waits for the owner on a sensitive change',
      FAKE_SCENARIOS.sensitive,
      [...TO_EVALUATE, 'your_review', 'waiting'],
    ],
    [
      'waits when the third send-back leaves build no rounds',
      FAKE_SCENARIOS['round-limit'],
      ['spec', 'build', 'checks', 'build', 'checks', 'build', 'checks', 'waiting'],
    ],
    [
      'counts send-backs from different steps together',
      { checks: ['fail'], review: ['changes'], watch_ci: ['fail'] },
      [...TO_CHECKS, ...TO_REVIEW.slice(1), ...TO_EVALUATE.slice(1), ...SHIP, 'waiting'],
    ],
    ['fails on an outcome nobody wired', { review: ['shrug'] }, [...TO_REVIEW, 'failed']],
  ])('%s', async (_name, script, expected) => {
    expect((await runScript(script)).path()).toEqual(expected);
  });

  it('says why it waits', async () => {
    const waiting = await runScript(FAKE_SCENARIOS.sensitive);
    expect(waiting.job()).toMatchObject({ currentStep: 'your_review', reason: 'human' });
    const spent = await runScript(FAKE_SCENARIOS['round-limit']);
    expect(spent.job()).toMatchObject({ reason: 'round_limit', rounds: { build: 3 } });
  });

  it('keeps the steps and template it started with', async () => {
    const leo = setup();
    const { definition } = leo.library.resolveStep({ id: 'build', tag: 'latest' });
    leo.library.saveStep({ ...definition, name: 'Second' });
    const template = structuredClone(TEMPLATE);
    const seen: string[] = [];
    const engine = leo.engine(
      all(async function* ({ job, step }) {
        seen.push(`${step.id}@r${step.revision}`);
        if (job.currentStep === 'spec') {
          leo.library.saveStep({ ...definition, name: 'Third' });
          Object.assign(template.steps['build']?.next ?? {}, { ok: 'gone' });
        }
        yield await Promise.resolve({
          type: 'ended' as const,
          outcome: step.definition.outcomes[0] ?? '',
        });
      }),
    );
    engine.startJob(template, INPUTS);
    await engine.idle();
    expect(leo.job().status).toBe('done');
    expect(seen).toContain('build@r2');
    expect(leo.library.revisionsOf('build')).toHaveLength(3);
  });

  it('is not started when the template names a step that is not there', () => {
    const leo = setup();
    const spec = { use: { id: 'specs', tag: 'latest' }, next: { ok: 'done' } };
    expect(() =>
      leo.engine(fakeExecutors()).startJob({ ...TEMPLATE, steps: { spec } }, INPUTS),
    ).toThrow('There is no step "specs"');
    expect(leo.log.eventsSince(0)).toEqual([]);
  });

  it('runs beside others', async () => {
    const leo = setup();
    const engine = leo.engine(fakeExecutors({ checks: ['fail'] }));
    const ids = [engine.startJob(TEMPLATE, INPUTS), engine.startJob(TEMPLATE, INPUTS)];
    await engine.idle();
    expect(ids).toEqual(['1', '2']);
    expect(ids.map((id) => leo.path(id))).toEqual([
      [...TO_CHECKS, ...AGAIN],
      [...TO_CHECKS, ...AGAIN],
    ]);
  });
});

describe('an executor', () => {
  it('gets the job, the step, the round and the last note', async () => {
    const leo = setup();
    const contexts: StepContext[] = [];
    const engine = leo.engine(
      all(async function* (context) {
        contexts.push(context);
        const { currentStep } = context.job;
        const fails = currentStep === 'checks' && context.round === 1;
        yield await Promise.resolve({ type: 'session' as const, id: 'abc' });
        yield { type: 'output', text: 'hm' };
        yield fails
          ? { type: 'ended', outcome: 'fail', note: '2 tests fail' }
          : { type: 'ended', outcome: context.step.definition.outcomes[0] ?? '' };
      }),
    );
    engine.startJob(TEMPLATE, INPUTS);
    await engine.idle();
    const [, first, , second, third] = contexts;
    expect(first).toMatchObject({ step: { id: 'build', revision: 1 }, round: 1, note: null });
    expect(second).toMatchObject({ step: { id: 'build' }, round: 2, note: '2 tests fail' });
    expect(second?.job).toMatchObject({ id: '1', inputs: INPUTS, currentStep: 'build' });
    expect(second?.signal.aborted).toBe(false);
    expect(third).toMatchObject({ step: { id: 'checks' }, note: null });
    expect(leo.log.eventsOf('1').slice(2, 4)).toMatchObject([
      { type: 'step_event', step: 'spec', event: { type: 'session', id: 'abc' } },
      { type: 'step_event', step: 'spec', event: { type: 'output', text: 'hm' } },
    ]);
  });

  it('that throws fails the job with the error', async () => {
    const leo = setup();
    const engine = leo.engine(
      all(() => {
        throw new Error('no space left');
      }),
    );
    engine.startJob(TEMPLATE, INPUTS);
    await engine.idle();
    expect(leo.job()).toMatchObject({
      status: 'failed',
      reason: 'no space left',
      currentStep: 'spec',
    });
  });

  it('that stops without an outcome fails the job', async () => {
    const leo = setup();
    const engine = leo.engine(
      all(async function* () {
        yield await Promise.resolve({ type: 'output' as const, text: 'bye' });
      }),
    );
    engine.startJob(TEMPLATE, INPUTS);
    await engine.idle();
    expect(leo.job()).toMatchObject({
      status: 'failed',
      reason: 'Step "spec" stopped without an outcome',
    });
  });
});
