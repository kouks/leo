import type { Executors, StepExecutor } from './executor';

/** What each run of a step ends with, by step key and then by round. Null waits for the owner. */
export type FakeScript = Readonly<Record<string, readonly (string | null)[]>>;

/** Executors that do nothing but end. A round with no script gets the step's first outcome. */
export const fakeExecutors = (script: FakeScript = {}): Executors => {
  const fake: StepExecutor = {
    async *run({ job, step, round }) {
      const scripted = script[job.currentStep ?? '']?.[round - 1];
      const outcome = scripted === undefined ? step.definition.outcomes[0] : scripted;
      yield await Promise.resolve(
        typeof outcome === 'string' ? { type: 'ended', outcome } : { type: 'waiting' },
      );
    },
  };
  return { agent: fake, script: fake, gate: fake, action: fake, human: fake };
};
