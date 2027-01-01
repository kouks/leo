import { all, INPUTS, setup, TEMPLATE } from '@leo/core/engineFixture';
import type { StepExecutor } from '@leo/core/executor';
import { expect, it } from 'vitest';

import { withResults } from './withResults';

it('puts what a step left on its end, once the step is over', async () => {
  const order: string[] = [];
  const build: StepExecutor = {
    async *run() {
      yield await Promise.resolve({ type: 'output' as const, text: 'Working' });
      order.push('committed');
      yield { type: 'ended', outcome: 'ok', note: 'Added a' };
    },
  };
  const collect = () => {
    order.push('collected');
    return Promise.resolve({ commit: 'abc123' });
  };
  const leo = setup();
  const engine = leo.engine(all(withResults(build, collect).run));
  const use = { id: 'build', tag: 'latest' };
  engine.startJob({ ...TEMPLATE, steps: { build: { use, next: { ok: 'done' } } } }, INPUTS);
  await engine.idle();
  expect(leo.log.eventsOf('1').slice(2)).toMatchObject([
    { type: 'step_event', event: { text: 'Working' } },
    { type: 'step_ended', outcome: 'ok', note: 'Added a', commit: 'abc123' },
    { type: 'done' },
  ]);
  expect(order).toEqual(['committed', 'collected']);
});
