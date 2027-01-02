import {
  type CanUseTool,
  type Options,
  query as startSession,
  type SDKMessage,
  type SDKUserMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { invariant } from '@leo/core/assert';
import type { StepContext } from '@leo/core/executor';
import type { Report } from '@leo/core/reports';

import { agentEnv, type AgentEnvOptions } from './agentEnv';
import { agentOptions } from './agentOptions';
import { agentServers } from './agentServers';
import { startContainer } from './docker/startContainer';
import type { ToolsOf } from './leoTool';
import type { Workspace } from './workspace';

type Session = { readonly prompt: AsyncIterable<SDKUserMessage>; readonly options: Options };

export type SessionOptions = Pick<AgentEnvOptions, 'env'> & {
  /** Reads what `claude setup-token` printed. Throws if the owner has not saved it. */
  readonly readToken: () => string;
  /** Another Claude Code than the SDK's own, for an agent that runs on this computer. */
  readonly claudePath?: string | undefined;
  readonly toolsOf?: ToolsOf;
  /** Tests pass a stand-in: a real session uses the owner's subscription. */
  readonly query?: (session: Session) => AsyncIterable<SDKMessage>;
};

/** An abort controller that follows a signal. */
const following = (signal: AbortSignal): AbortController => {
  const controller = new AbortController();
  const abort = () => {
    controller.abort();
  };
  if (signal.aborted) abort();
  signal.addEventListener('abort', abort, { once: true });
  return controller;
};

type Opening = {
  readonly context: StepContext;
  readonly workspace: Workspace;
  /** What Leo says. The session stays open for as long as there may be more. */
  readonly prompt: AsyncIterable<SDKUserMessage>;
  /** Is asked about whatever the step does not allow. */
  readonly canUseTool: CanUseTool;
  /** Hears of what Leo does for the agent. */
  readonly report: Report;
};

/** Which Claude Code to start, and where. An agent image has its own. */
const placeOf = (
  { containers }: Workspace,
  claudePath: string | undefined,
): Pick<Options, 'pathToClaudeCodeExecutable' | 'spawnClaudeCodeProcess'> => {
  if (containers !== undefined) {
    return {
      pathToClaudeCodeExecutable: 'claude',
      spawnClaudeCodeProcess: (program) => startContainer(containers.agent, program),
    };
  }
  return claudePath === undefined ? {} : { pathToClaudeCodeExecutable: claudePath };
};

/** Starts the Claude session of a step, or goes on with it. */
export const openSession = (
  { env, readToken, claudePath, toolsOf = () => [], query = startSession }: SessionOptions,
  { context, workspace, prompt, canUseTool, report }: Opening,
): AsyncIterable<SDKMessage> => {
  const { definition: step } = context.step;
  invariant(step.type === 'agent', `"${step.id}" is not an agent step`);
  const { session } = context.job;
  return query({
    prompt,
    options: {
      ...agentOptions(step, workspace, agentServers(step.access, toolsOf(context), report)),
      ...(session !== null && { resume: session }),
      canUseTool,
      env: agentEnv({ env, token: readToken(), workspace }),
      abortController: following(context.signal),
      ...placeOf(workspace, claudePath),
    },
  });
};
