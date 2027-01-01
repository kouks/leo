import { must } from '@leo/core/assert';
import { all, INPUTS, setup, TEMPLATE } from '@leo/core/engineFixture';
import type { StepContext } from '@leo/core/executor';

/** What the executors' tests share. */

/** Leo's own environment, with a secret that no step may see. */
export const LEO_ENV = { PATH: '/usr/bin:/bin', HOME: '/home/owner', GH_TOKEN: 'secret' };

/** What a real job gives a built-in step on its first round. */
export const contextAt = async (id: string): Promise<StepContext> => {
  const contexts: StepContext[] = [];
  const engine = setup().engine(
    all(async function* (context) {
      contexts.push(context);
      const outcome = must(context.step.definition.outcomes[0], 'No outcomes');
      yield await Promise.resolve({ type: 'ended', outcome, note: 'All 12 tests pass' });
    }),
  );
  engine.startJob(TEMPLATE, INPUTS);
  await engine.idle();
  return must(
    contexts.find(({ step }) => step.id === id),
    `The job had no "${id}"`,
  );
};
