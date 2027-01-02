import path from 'node:path';

import { must } from '@leo/core/assert';
import type { Executors, StepContext, StepExecutor } from '@leo/core/executor';
import { humanExecutor } from '@leo/core/humanExecutor';
import type { Job } from '@leo/core/job';
import { createAgentExecutor } from '@leo/runner/agentExecutor';
import type { Container } from '@leo/runner/docker/container';
import { HOME_LABEL, JOB_LABEL } from '@leo/runner/docker/readyDocker';
import { createScriptExecutor } from '@leo/runner/scriptExecutor';
import type { Containers, Workspace } from '@leo/runner/workspace';

import type { JobClones } from '../git/jobClones';
import { withResults } from '../git/withResults';
import { readAgentFile } from './agentFile';
import { readToken } from './claudeToken';
import { sourceOf } from './newJob';

/** shortcut: a step Leo can't do yet ends with its first outcome. M6 and M8 replace these. */
const skipped: StepExecutor = {
  async *run({ step: { definition } }) {
    yield await Promise.resolve({ type: 'output' as const, text: 'Skipped' });
    yield { type: 'ended', outcome: must(definition.outcomes[0], 'A step has outcomes') };
  },
};

export type RealExecutorsOptions = {
  readonly clones: JobClones;
  readonly home: string;
  /** Leo's own environment. */
  readonly env: NodeJS.ProcessEnv;
  /** The image that steps run in. Without it they run on this computer. */
  readonly image: string | null;
};

/** Everything that the steps of the job can reach. Its folders are where they are on this computer. */
const containersOf = (
  { dir, home: sessions, inputs }: Workspace,
  labels: Container['labels'],
  image: string,
): Containers => {
  const having = (...folders: readonly string[]): Container => ({
    image,
    labels,
    mounts: Object.fromEntries(folders.map((folder) => [folder, folder])),
  });
  return { agent: having(dir, sessions, inputs), script: having(dir) };
};

/** Runs steps for real, each job in its own clone. Throws if `env` has an API key. */
export const realExecutors = ({ clones, home, env, image }: RealExecutorsOptions): Executors => {
  const workspaceOf = async (job: Job): Promise<Workspace> => {
    const workspace = await clones.open(sourceOf(job));
    if (image === null) return workspace;
    const labels = { [HOME_LABEL]: home, [JOB_LABEL]: job.id };
    return { ...workspace, containers: containersOf(workspace, labels, image) };
  };
  const options = { env, workspaceOf };
  const collect = async ({ job, step }: StepContext) => {
    const source = sourceOf(job);
    const made = await clones.collect(source, job.commit);
    if (step.id !== 'spec') return made;
    const { inputs } = await clones.open(source);
    const spec = readAgentFile(path.join(inputs, 'SPEC.md'));
    return { ...made, ...(spec !== null && { spec }) };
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
