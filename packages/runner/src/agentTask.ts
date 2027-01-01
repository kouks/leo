import type { CheckResult, StepContext } from '@leo/core/executor';

import type { Workspace } from './workspace';

const resultOf = ({ name, exitCode, output }: CheckResult): string =>
  exitCode === 0
    ? `${name} passed when Leo ran it after the last change.`
    : `${name} ended with exit code ${exitCode}. The end of its output:\n<output>\n${output}\n</output>`;

export type AgentTaskOptions = Pick<Workspace, 'base' | 'inputs'> & {
  /** The names of the files in `inputs`. */
  readonly files: readonly string[];
};

/** The first message of a step's session. What the agent is there for is its system prompt. */
export const agentTask = (
  { step, round, note, job }: StepContext,
  { base, inputs, files }: AgentTaskOptions,
): string =>
  [
    `Do the step "${step.definition.name}", round ${round}.`,
    `You are in the job's own clone of the repository, on its own branch. The branch started at commit ${base}.`,
    [`The inputs folder is ${inputs}. It has:`, ...files.map((file) => `- ${file}`)].join('\n'),
    ...(note === null ? [] : [`The step before says:\n${note}`]),
    ...job.checks.map(resultOf),
  ].join('\n\n');
