import {
  type Options,
  query as startSession,
  type SDKMessage,
  type SDKResultMessage,
  type SDKUserMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { invariant, must } from '@leo/core/assert';
import type { StepExecutor } from '@leo/core/executor';
import type { Job } from '@leo/core/job';

import { agentEnv, type AgentEnvOptions, refuseApiKey } from './agentEnv';
import { agentOptions } from './agentOptions';
import { endOf } from './agentOutcome';
import { agentTask } from './agentTask';

export type Workspace = {
  /** The job's copy of the repository. */
  readonly dir: string;
  /** The home folder of the job's agents. Claude keeps their sessions in it. */
  readonly home: string;
};

type Session = { readonly prompt: AsyncIterable<SDKUserMessage>; readonly options: Options };

export type AgentExecutorOptions = Omit<AgentEnvOptions, 'home'> & {
  readonly workspaceOf: (job: Job) => Workspace;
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
  const { env, token, workspaceOf, query = startSession } = options;
  refuseApiKey(env);

  return {
    async *run(context) {
      const { definition: step } = context.step;
      invariant(step.type === 'agent', `"${step.id}" is not an agent step`);
      const { dir, home } = workspaceOf(context.job);
      const session = query({
        prompt: conversation(agentTask(context)),
        options: {
          ...agentOptions(step),
          cwd: dir,
          env: agentEnv({ env, token, home }),
          abortController: following(context.signal),
        },
      });
      let result: SDKResultMessage | undefined;
      for await (const message of session) {
        if (message.type === 'system' && message.subtype === 'init') {
          yield { type: 'session', id: message.session_id };
        }
        if (message.type !== 'result') continue;
        result = message;
        // Leaving the loop ends the process and whatever the agent left running.
        break;
      }
      yield endOf(must(result, 'The agent stopped without an answer'), step.outcomes);
    },
  };
};
