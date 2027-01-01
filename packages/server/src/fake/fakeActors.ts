import { must } from '@leo/core/assert';
import type { Executors, StepContext, StepEvent, StepExecutor } from '@leo/core/executor';
import { fakeExecutors } from '@leo/core/fakeExecutors';
import type { Job } from '@leo/core/job';

import { CAST, type FakeJob } from './cast';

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

const castOf = ({ inputs }: Job): FakeJob => {
  const ref = inputs['ticket']?.[0]?.ref;
  return must(
    CAST.find(({ source }) => source === ref),
    `No fake job is about ${ref}`,
  );
};

const sayings = (key: string, files: FakeJob['files']): readonly StepEvent[] =>
  (LINES[key]?.(files) ?? []).map(([text, code]) => ({
    type: 'output',
    text,
    ...(code !== undefined && { code }),
  }));

/** What a step leaves for the others. */
const leftBy = (key: string, note: string | undefined) => {
  if (note === undefined) return {};
  return key === 'spec' ? { spec: note } : { note };
};

/** Plays each job as the cast has it. `pause` comes before everything that happens. */
export const fakeActors = (pause: (context: StepContext) => Promise<void>): Executors => {
  const actor: StepExecutor = {
    async *run(context) {
      const { script, files, notes } = castOf(context.job);
      const key = context.job.currentStep ?? '';
      const left = leftBy(key, notes[key]);
      for (const saying of sayings(key, files)) {
        await pause(context);
        yield saying;
      }
      await pause(context);
      if (context.step.definition.type === 'agent') yield { type: 'usage', tokens: TOKENS };
      for await (const event of fakeExecutors(script).agent.run(context)) {
        yield event.type === 'ended' ? { ...event, ...left } : event;
      }
    },
  };
  return { agent: actor, script: actor, gate: actor, action: actor, human: actor };
};
