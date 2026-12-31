import { must } from '@leo/core/assert';
import type { Executors, StepContext, StepEvent, StepExecutor } from '@leo/core/executor';
import { fakeExecutors } from '@leo/core/fakeExecutors';
import type { Job } from '@leo/core/job';

import { CAST, type FakeJob } from './cast';

type Line = readonly [text: string, code?: string];

const TESTS: Line = ['Running', 'npm test'];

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

/** Plays each job as the cast has it. `pause` comes before everything that happens. */
export const fakeActors = (pause: (context: StepContext) => Promise<void>): Executors => {
  const actor: StepExecutor = {
    async *run(context) {
      const { script, files, notes } = castOf(context.job);
      const key = context.job.currentStep ?? '';
      const note = notes[key];
      for (const saying of sayings(key, files)) {
        await pause(context);
        yield saying;
      }
      await pause(context);
      for await (const event of fakeExecutors(script).agent.run(context)) {
        yield event.type === 'ended' && note !== undefined ? { ...event, note } : event;
      }
    },
  };
  return { agent: actor, script: actor, gate: actor, action: actor, human: actor };
};
