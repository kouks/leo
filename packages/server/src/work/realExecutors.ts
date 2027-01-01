import path from 'node:path';

import { must } from '@leo/core/assert';
import type { Executors, StepContext, StepExecutor } from '@leo/core/executor';
import { humanExecutor } from '@leo/core/humanExecutor';
import type { Job } from '@leo/core/job';
import { createAgentExecutor } from '@leo/runner/agentExecutor';
import { createScriptExecutor } from '@leo/runner/scriptExecutor';

import type { JobClones } from '../git/jobClones';
import { withResults } from '../git/withResults';
import { readAgentFile } from './agentFile';
import { readToken } from './claudeToken';
import { sourceOf } from './newJob';

/** shortcut: a step Leo can't do yet ends with its first outcome. M6 and M8 replace these. */
const skipped: StepExecutor = {
  async *run({ step: { definition } }) {
    yield await Promise.resolve({ type: 'output' as const, text: `${definition.name}: skipped` });
    yield { type: 'ended', outcome: must(definition.outcomes[0], 'A step has outcomes') };
  },
};

export type RealExecutorsOptions = {
  readonly clones: JobClones;
  readonly home: string;
  /** Leo's own environment. */
  readonly env: NodeJS.ProcessEnv;
};

/** Runs steps for real, each job in its own clone. Throws if `env` has an API key. */
export const realExecutors = ({ clones, home, env }: RealExecutorsOptions): Executors => {
  const options = { env, workspaceOf: (job: Job) => clones.open(sourceOf(job)) };
  const collect = async ({ job, step }: StepContext) => {
    const source = sourceOf(job);
    const commit = await clones.collect(source);
    if (step.id !== 'spec') return { commit };
    const { inputs } = await clones.open(source);
    const spec = readAgentFile(path.join(inputs, 'SPEC.md'));
    return { commit, ...(spec !== null && { spec }) };
  };
  const agent = createAgentExecutor({
    ...options,
    readToken: () => readToken(home),
    // The end-to-end tests have a stand-in for Claude.
    claudePath: env['LEO_CLAUDE_PATH'],
  });
  return {
    agent: withResults(agent, collect),
    script: withResults(createScriptExecutor(options), collect),
    gate: skipped,
    action: skipped,
    human: humanExecutor,
  };
};
