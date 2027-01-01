import { readdirSync } from 'node:fs';

import {
  type Options,
  query as startSession,
  type SDKMessage,
  type SDKResultMessage,
  type SDKUserMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { invariant, must } from '@leo/core/assert';
import type { StepExecutor } from '@leo/core/executor';

import { createActivity } from './agentActivity';
import { agentEnv, type AgentEnvOptions, refuseApiKey } from './agentEnv';
import { agentOptions } from './agentOptions';
import { endOf, tokensOf } from './agentOutcome';
import { agentTask } from './agentTask';
import type { WorkspaceOf } from './workspace';

type Session = { readonly prompt: AsyncIterable<SDKUserMessage>; readonly options: Options };

export type AgentExecutorOptions = Pick<AgentEnvOptions, 'env'> & {
  readonly workspaceOf: WorkspaceOf;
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

/** What the owner's side says in a session. Only the task, as yet. */
const conversation = (task: string): AsyncIterable<SDKUserMessage> => ({
  async *[Symbol.asyncIterator]() {
    yield await Promise.resolve({
      type: 'user',
      parent_tool_use_id: null,
      message: { role: 'user', content: task },
    });
  },
});

/** Runs an agent step as one Claude session of its own. Throws if `env` has an API key. */
export const createAgentExecutor = (options: AgentExecutorOptions): StepExecutor => {
  const { env, readToken, workspaceOf, claudePath, query = startSession } = options;
  refuseApiKey(env);

  return {
    async *run(context) {
      const { definition: step } = context.step;
      invariant(step.type === 'agent', `"${step.id}" is not an agent step`);
      const workspace = await workspaceOf(context.job);
      const { home, inputs } = workspace;
      const files = readdirSync(inputs).sort();
      const session = query({
        prompt: conversation(agentTask(context, { ...workspace, files })),
        options: {
          ...agentOptions(step, workspace),
          env: agentEnv({ env, token: readToken(), home }),
          abortController: following(context.signal),
          ...(claudePath !== undefined && { pathToClaudeCodeExecutable: claudePath }),
        },
      });
      const activity = createActivity(workspace);
      let result: SDKResultMessage | undefined;
      for await (const message of session) {
        if (message.type === 'system' && message.subtype === 'init') {
          yield { type: 'session', id: message.session_id };
        }
        yield* activity.take(message);
        if (message.type !== 'result') continue;
        result = message;
        // Leaving the loop ends the process and whatever the agent left running.
        break;
      }
      yield* activity.rest();
      const end = must(result, 'The agent stopped without an answer');
      yield { type: 'usage', tokens: tokensOf(end) };
      yield endOf(end, step.outcomes);
    },
  };
};
