import type { Executors, StepContext, StepEvent, StepExecutor } from '@leo/core/executor';
import { fakeExecutors } from '@leo/core/fakeExecutors';

import { castOf, type FakeJob } from './cast';
import { FAKE_ASKS } from './fakeAsks';
import { fakeChecks, fakeCount, filesIn } from './fakeChange';

type Line = readonly [text: string, code?: string];

const TESTS: Line = ['Running', 'npm test'];

/** What an agent uses in a step. */
const TOKENS = 41_000;

/** What an agent is told of the owner's plan. */
const planUsage = (): StepEvent => ({
  type: 'plan',
  usage: {
    used: 0.62,
    resetsAt: new Date(Date.now() + 2 * 3_600_000).toISOString(),
    isReached: false,
  },
});

/** What happens in each step, by its key. A step that isn't here has nothing to say. */
const LINES: Readonly<Record<string, (files: FakeJob['files']) => readonly Line[]>> = {
  spec: (files) => [['Read the ticket'], ...files.map((file): Line => ['Read', file])],
  build: (files) => [...files.map((file): Line => ['Edited', file]), TESTS],
  checks: () => [TESTS, ['Running', 'npm run lint']],
  review: ([file]) => [['Read the diff'], ['Read', file]],
  open_pr: () => [['Pushed the branch']],
  watch_ci: () => [['Waiting for CI'], ['The tests passed']],
};

/** Nothing once it has an answer: it goes on from where it asked. */
const sayings = ({ job }: StepContext, files: FakeJob['files']): readonly StepEvent[] =>
  (job.answer === null ? (LINES[job.currentStep ?? '']?.(files) ?? []) : []).map(
    ([text, code]) => ({ type: 'output', text, ...(code !== undefined && { code }) }),
  );

/** What a step has to say: the spec, or why it sends the job back. */
const wordsOf = (key: string, isGood: boolean, note: string | undefined) => {
  if (note === undefined) return {};
  if (key === 'spec') return { spec: note };
  return isGood ? {} : { note };
};

/** How a step ends or waits, with all that it leaves for the others and for the owner to look at. */
const withMore = (event: StepEvent, { job, round, step }: StepContext): StepEvent => {
  const { source, notes, files } = castOf(job);
  const key = job.currentStep ?? '';
  if (event.type === 'waiting') return { ...event, ask: FAKE_ASKS[source] ?? event.ask };
  if (event.type !== 'ended') return event;
  const isGood = event.outcome === step.definition.outcomes[0];
  const changes = fakeCount(filesIn(files, round === 1));
  return {
    ...event,
    ...wordsOf(key, isGood, notes[key]),
    ...(key === 'build' && { commit: `made-up-${round}`, changes }),
    ...(key === 'checks' && fakeChecks(event.outcome)),
  };
};

/** Plays each job as the cast has it. `pause` comes before everything that happens. */
export const fakeActors = (pause: (context: StepContext) => Promise<void>): Executors => {
  const actor: StepExecutor = {
    async *run(context) {
      const { script, files } = castOf(context.job);
      for (const saying of sayings(context, filesIn(files, context.round === 1))) {
        await pause(context);
        yield saying;
      }
      await pause(context);
      if (context.step.definition.type === 'agent') {
        yield planUsage();
        yield {
          type: 'usage',
          session: `${context.job.currentStep} ${context.round}`,
          tokens: TOKENS,
        };
      }
      for await (const event of fakeExecutors(script).agent.run(context)) {
        yield withMore(event, context);
      }
    },
  };
  return { agent: actor, script: actor, gate: actor, action: actor, human: actor };
};
