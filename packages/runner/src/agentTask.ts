import type { CheckResult, StepContext } from '@leo/core/executor';

import { told } from './agentAsk';
import type { Workspace } from './workspace';

const resultOf = ({ name, exitCode, output }: CheckResult): string =>
  exitCode === 0
    ? `${name} passed when Leo ran it after the last change.`
    : `${name} ended with exit code ${exitCode}. The end of its output:\n<output>\n${output}\n</output>`;

/** For an agent that takes over from another one in the same round. */
const BEFORE =
  'An agent was at this step before you, and its session is gone. The clone is as it left it. This is what the owner told it.';

/** A message from the owner. Claude Code would take one that starts with `/` for a command. */
export const ownersWords = (text: string): string => `The owner says:\n${text}`;

export type AgentTaskOptions = Pick<Workspace, 'base' | 'inputs'> & {
  /** The names of the files in `inputs`. */
  readonly files: readonly string[];
};

/** The first message of a step's session. What the agent is there for is its system prompt. */
export const agentTask = (
  { step, round, note, job }: StepContext,
  { base, inputs, files }: AgentTaskOptions,
): string => {
  const said = (wasRead: boolean): readonly string[] =>
    job.messages.filter(({ isRead }) => isRead === wasRead).map(({ text }) => ownersWords(text));
  const before = [...job.answers.map(told), ...said(true)];
  return [
    `Do the step "${step.definition.name}", round ${round}.`,
    `You are in the job's own clone of the repository, on its own branch. The branch started at commit ${base}.`,
    [`The inputs folder is ${inputs}. It has:`, ...files.map((file) => `- ${file}`)].join('\n'),
    ...(note === null ? [] : [`The step before says:\n${note}`]),
    ...job.checks.map(resultOf),
    ...(before.length === 0 ? [] : [BEFORE, ...before]),
    ...said(false),
  ].join('\n\n');
};
