import type { Executors, StepContext, StepEvent, StepExecutor } from '@leo/core/executor';
import { fakeExecutors } from '@leo/core/fakeExecutors';

import { castOf, type FakeJob } from './cast';
import { fakeChecks } from './fakeChange';

type Line = readonly [text: string, code?: string];

const TESTS: Line = ['Running', 'npm test'];

/** What an agent uses in a step. */
const TOKENS = 41_000;

/** What happens in each step, by its key. A step that isn't here has nothing to say. */
const LINES: Readonly<Record<string, (files: FakeJob['files']) => readonly Line[]>> = {
  spec: (files) => [['Read the ticket'], ...files.map((file): Line => ['Read', file])],
  build: (files) => [...files.map((file): Line => ['Edited', file]), TESTS],
  checks: () => [TESTS, ['Running', 'npm run lint']],
  review: ([file]) => [['Read the diff'], ['Read', file]],
  open_pr: () => [['Pushed the branch']],
  watch_ci: () => [['Waiting for CI'], ['The tests passed']],
};

const sayings = (key: string, files: FakeJob['files']): readonly StepEvent[] =>
  (LINES[key]?.(files) ?? []).map(([text, code]) => ({
    type: 'output',
    text,
    ...(code !== undefined && { code }),
  }));

/** What a step leaves for the others, and for the owner to look at. */
const leftBy = (key: string, round: number, note: string | undefined) => ({
  ...(note !== undefined && (key === 'spec' ? { spec: note } : { note })),
  ...(key === 'build' && { commit: `made-up-${round}` }),
});

/** Plays each job as the cast has it. `pause` comes before everything that happens. */
export const fakeActors = (pause: (context: StepContext) => Promise<void>): Executors => {
  const actor: StepExecutor = {
    async *run(context) {
      const { script, files, notes } = castOf(context.job);
      const key = context.job.currentStep ?? '';
      const left = leftBy(key, context.round, notes[key]);
      for (const saying of sayings(key, files)) {
        await pause(context);
        yield saying;
      }
      await pause(context);
      if (context.step.definition.type === 'agent') {
        yield { type: 'usage', session: `${key} ${context.round}`, tokens: TOKENS };
      }
      for await (const event of fakeExecutors(script).agent.run(context)) {
        if (event.type !== 'ended') yield event;
        else yield { ...event, ...left, ...(key === 'checks' && fakeChecks(event.outcome)) };
      }
    },
  };
  return { agent: actor, script: actor, gate: actor, action: actor, human: actor };
};
