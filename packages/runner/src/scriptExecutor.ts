import { invariant, must } from '@leo/core/assert';
import type { CheckResult, StepExecutor } from '@leo/core/executor';
import type { ScriptStep } from '@leo/core/step';

import { runCommand } from './runCommand';
import { stepEnv } from './stepEnv';
import type { WorkspaceOf } from './workspace';

export type ScriptExecutorOptions = {
  /** Leo's own environment. */
  readonly env: NodeJS.ProcessEnv;
  readonly workspaceOf: WorkspaceOf;
};

const outcomeOf = ({ id, exitCodes }: ScriptStep, failed: readonly CheckResult[]): string => {
  const exitCode = failed[0]?.exitCode ?? 0;
  if (exitCodes === undefined) return exitCode === 0 ? 'pass' : 'fail';
  return must(exitCodes[exitCode], `"${id}" has no outcome for exit code ${exitCode}`);
};

/** "Tests and Lint failed" */
const noteOf = (failed: readonly CheckResult[]): string =>
  `${new Intl.ListFormat('en').format(failed.map(({ name }) => name))} failed`;

/** Runs the commands of a script step. Nothing from an agent or a ticket gets into them. */
export const createScriptExecutor = (options: ScriptExecutorOptions): StepExecutor => ({
  async *run({ job, step: { definition: step }, signal }) {
    invariant(step.type === 'script', `"${step.id}" is not a script step`);
    const { dir, home, containers } = await options.workspaceOf(job);
    // A container has an environment of its own.
    const env = { ...(containers === undefined && stepEnv(options.env, home)), CI: '1' };
    const place = { cwd: dir, env, container: containers?.script };
    const checks: CheckResult[] = [];
    for (const command of step.commands) {
      yield { type: 'output', text: 'Running', code: command.run };
      checks.push(await runCommand(command, { ...place, signal }));
    }
    const failed = checks.filter(({ exitCode }) => exitCode !== 0);
    const note = failed.length === 0 ? {} : { note: noteOf(failed) };
    yield { type: 'ended', outcome: outcomeOf(step, failed), ...note, checks };
  },
});
