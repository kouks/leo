import { readdirSync } from 'node:fs';

import {
  type CanUseTool,
  type Options,
  query as startSession,
  type SDKMessage,
  type SDKUserMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { invariant } from '@leo/core/assert';
import type { StepContext } from '@leo/core/executor';

import { answerMessage } from './agentAsk';
import { agentEnv, type AgentEnvOptions } from './agentEnv';
import { agentOptions } from './agentOptions';
import { agentTask } from './agentTask';
import type { Workspace } from './workspace';

type Session = { readonly prompt: AsyncIterable<SDKUserMessage>; readonly options: Options };

export type SessionOptions = Pick<AgentEnvOptions, 'env'> & {
  /** Reads what `claude setup-token` printed. Throws if the owner has not saved it. */
  readonly readToken: () => string;
  /** Another Claude Code than the SDK's own. */
  readonly claudePath?: string | undefined;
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

/** What Leo's side says in a session: the task, or what the owner answered. */
const conversation = (content: string): AsyncIterable<SDKUserMessage> => ({
  async *[Symbol.asyncIterator]() {
    yield await Promise.resolve({
      type: 'user',
      parent_tool_use_id: null,
      message: { role: 'user', content },
    });
  },
});

/** For a session that was cut short at its work. */
const CARRY_ON =
  'Leo stopped while you were at work, and is back. See how far you came, and carry on with the step.';

/** What Leo says first in this run, and the session it goes on with, if the step has one. */
const openingOf = (context: StepContext, workspace: Workspace) => {
  const { session, answer } = context.job;
  if (session !== null) {
    return { says: answer === null ? CARRY_ON : answerMessage(answer), resume: session };
  }
  const files = readdirSync(workspace.inputs).sort();
  return { says: agentTask(context, { ...workspace, files }) };
};

type Opening = {
  readonly context: StepContext;
  readonly workspace: Workspace;
  /** Is asked about whatever the step does not allow. */
  readonly canUseTool: CanUseTool;
};

/** Starts the Claude session of a step, or goes on with it. */
export const openSession = (
  { env, readToken, claudePath, query = startSession }: SessionOptions,
  { context, workspace, canUseTool }: Opening,
): AsyncIterable<SDKMessage> => {
  const { definition: step } = context.step;
  invariant(step.type === 'agent', `"${step.id}" is not an agent step`);
  const { says, ...resume } = openingOf(context, workspace);
  return query({
    prompt: conversation(says),
    options: {
      ...agentOptions(step, workspace),
      ...resume,
      canUseTool,
      env: agentEnv({ env, token: readToken(), home: workspace.home }),
      abortController: following(context.signal),
      ...(claudePath !== undefined && { pathToClaudeCodeExecutable: claudePath }),
    },
  });
};
