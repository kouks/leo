import type { Executors, StepEvent, StepExecutor } from './executor';
import { humanExecutor } from './humanExecutor';

/** What each run of a step ends with, by step key and then by round. Null asks the owner first. */
export type FakeScript = Readonly<Record<string, readonly (string | null)[]>>;

/** What a step asks that has no question of its own. */
const QUESTION: StepEvent = {
  type: 'waiting',
  ask: {
    kind: 'question',
    prompt: 'Carry on like this?',
    choices: ['Yes', 'No'].map((label) => ({ id: label, label })),
    takesText: true,
  },
};

/** Executors that do nothing but end. A round with no script gets the step's first outcome. */
export const fakeExecutors = (script: FakeScript = {}): Executors => {
  const fake: StepExecutor = {
    async *run(context) {
      const { job, step, round } = context;
      const { type, outcomes } = step.definition;
      const scripted = script[job.currentStep ?? '']?.[round - 1];
      const ending: StepEvent = { type: 'ended', outcome: scripted ?? outcomes[0] ?? '' };
      if (scripted !== null) yield await Promise.resolve(ending);
      else if (type === 'human') yield* humanExecutor.run(context);
      else yield job.answers.length === 0 ? QUESTION : ending;
    },
  };
  return { agent: fake, script: fake, gate: fake, action: fake, human: fake };
};
