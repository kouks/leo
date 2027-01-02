import { must } from '@leo/core/assert';
import type { Executors, StepContext, StepExecutor } from '@leo/core/executor';
import { humanExecutor } from '@leo/core/humanExecutor';
import type { Job } from '@leo/core/job';
import type { StepRevision } from '@leo/core/step';
import { createAgentExecutor } from '@leo/runner/agentExecutor';
import { createScriptExecutor } from '@leo/runner/scriptExecutor';

import type { JobClones } from '../git/jobClones';
import { withResults } from '../git/withResults';
import type { Registry } from '../integrations/registry';
import { createActionExecutor } from './actionExecutor';
import { readToken } from './claudeToken';
import { integrationTools } from './integrationTools';
import { sourceOf } from './newJob';

/** shortcut: a step Leo can't do yet ends with its first outcome. M8 replaces these. */
const skipped: StepExecutor = {
  async *run({ step: { definition } }) {
    yield await Promise.resolve({ type: 'output' as const, text: 'Skipped' });
    yield { type: 'ended', outcome: must(definition.outcomes[0], 'A step has outcomes') };
  },
};

/** What GitHub is going to do in M8, for the built-in steps that are there already. */
const LATER: readonly string[] = ['github.open-pr', 'github.watch-ci'];
const isLater = ({ definition }: StepRevision): boolean =>
  definition.type === 'action' && LATER.includes(`${definition.integration}.${definition.action}`);

export type RealExecutorsOptions = {
  readonly clones: JobClones;
  readonly home: string;
  /** Leo's own environment. */
  readonly env: NodeJS.ProcessEnv;
  readonly integrations: Registry;
};

/** Runs steps for real, each job in its own clone. Throws if `env` has an API key. */
export const realExecutors = ({
  clones,
  home,
  env,
  integrations,
}: RealExecutorsOptions): Executors => {
  const options = { env, workspaceOf: (job: Job) => clones.open(sourceOf(job)) };
  const collect = async ({ job, step }: StepContext) => {
    const source = sourceOf(job);
    const made = await clones.collect(source, job.commit);
    if (step.id !== 'spec') return made;
    const spec = await clones.readInput(source, 'SPEC.md');
    return { ...made, ...(spec !== null && { spec }) };
  };
  const agent = createAgentExecutor({
    ...options,
    readToken: () => readToken(home),
    toolsOf: integrationTools(integrations),
    // The end-to-end tests have a stand-in for Claude.
    claudePath: env['LEO_CLAUDE_PATH'],
  });
  const action = createActionExecutor(integrations);
  return {
    agent: withResults(agent, collect),
    script: withResults(createScriptExecutor(options), collect),
    gate: skipped,
    action: {
      run: (context) => (isLater(context.step) ? skipped : action).run(context),
    },
    human: humanExecutor,
  };
};
