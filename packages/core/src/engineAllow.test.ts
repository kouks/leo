import { describe, expect, it } from 'vitest';

import type { Ask } from './ask';
import { all, INPUTS, setup, TEMPLATE } from './engineFixture';
import type { StepContext } from './executor';
import { fakeExecutors } from './fakeExecutors';

const MAKE: Ask = {
  kind: 'permission',
  prompt: 'Run this command?',
  code: 'make docs',
  rule: 'make docs',
  choices: ['once', 'always', 'deny'].map((id) => ({ id, label: id })),
};

/** A Leo whose build steps ask to make the docs unless they may. `asked` has their jobs. */
const startLeo = () => {
  const leo = setup();
  const asked: string[] = [];
  /** Whether a run of build has to ask first. */
  const asks = ({ job, step: { definition } }: StepContext): boolean =>
    definition.id === 'build' &&
    definition.type === 'agent' &&
    !definition.access.commands.includes('make docs') &&
    job.answer === null;
  const fakes = fakeExecutors({ checks: ['fail'] });
  const executors = all(async function* (context) {
    if (!asks(context)) {
      yield* fakes.agent.run(context);
      return;
    }
    asked.push(context.job.id);
    yield { type: 'waiting', ask: MAKE };
  });
  const engine = leo.engine(executors);
  const commandsOf = (tag: string) => {
    const step = leo.library.resolveStep({ id: 'build', tag }).definition;
    return step.type === 'agent' ? step.access.commands : [];
  };
  const answer = (choice: string) => {
    engine.resolve(engine.inbox()[0]?.id ?? '', { choice });
    return engine.idle();
  };
  const start = () => {
    engine.startJob(TEMPLATE, INPUTS);
    return engine.idle();
  };
  return {
    ...leo,
    engine,
    restarted: () => leo.engine(executors),
    asked,
    commandsOf,
    answer,
    start,
  };
};

describe('a command that is always allowed', () => {
  it('needs no answer again in the same step of the job, nor in later jobs', async () => {
    const leo = startLeo();
    await leo.start();
    await leo.answer('always');
    // Build ran twice, as the checks failed once.
    expect(leo.job()).toMatchObject({ status: 'done', rounds: { build: 2 } });
    await leo.start();
    expect(leo.job('2').status).toBe('done');
    expect(leo.asked).toEqual(['1']);
  });

  it('is in a new revision of the step, and the job keeps the one it has', async () => {
    const leo = startLeo();
    await leo.start();
    await leo.answer('always');
    expect(leo.commandsOf('latest')).toEqual(['npm', 'git', 'rg', 'make docs']);
    expect(leo.commandsOf('r1')).toEqual(['npm', 'git', 'rg']);
    expect(leo.job().template.steps['build']?.use.revision).toBe(1);
    expect(leo.job().allowed).toEqual({ build: ['make docs'] });
  });

  it('still asks in the jobs that were running', async () => {
    const leo = startLeo();
    await leo.start();
    await leo.start();
    await leo.answer('always');
    expect(leo.engine.inbox()).toMatchObject([{ jobId: '2' }]);
    await leo.answer('always');
    // Once more is not one more revision.
    expect(leo.library.revisionsOf('build')).toHaveLength(2);
  });

  it('keeps what the owner changed in the step meanwhile', async () => {
    const leo = startLeo();
    await leo.start();
    const { definition } = leo.library.resolveStep({ id: 'build', tag: 'latest' });
    leo.library.saveStep({ ...definition, name: 'Make' });
    await leo.answer('always');
    expect(leo.library.resolveStep({ id: 'build', tag: 'latest' }).definition.name).toBe('Make');
  });

  it('holds after a restart', async () => {
    const leo = startLeo();
    await leo.start();
    leo.log.append({ jobId: '1', type: 'answered', answer: { choice: 'always' } });
    const next = leo.restarted();
    next.carryOn();
    await next.idle();
    expect(leo.job().status).toBe('done');
    expect(leo.asked).toEqual(['1']);
  });
});

it('once allows nothing for later', async () => {
  const leo = startLeo();
  await leo.start();
  await leo.answer('once');
  expect(leo.engine.inbox()).toMatchObject([{ step: 'build' }]);
  expect(leo.asked).toEqual(['1', '1']);
  expect(leo.job().allowed).toEqual({});
  expect(leo.library.revisionsOf('build')).toHaveLength(1);
});
