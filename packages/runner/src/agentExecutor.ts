import type { SDKMessage, SDKResultMessage } from '@anthropic-ai/claude-agent-sdk';
import { invariant } from '@leo/core/assert';
import type { StepExecutor } from '@leo/core/executor';

import { createActivity } from './agentActivity';
import { createAsking } from './agentAsk';
import { refuseApiKey } from './agentEnv';
import { endOf, tokensOf } from './agentOutcome';
import { openSession, type SessionOptions } from './agentSession';
import type { WorkspaceOf } from './workspace';

export type AgentExecutorOptions = SessionOptions & { readonly workspaceOf: WorkspaceOf };

const isInit = (message: SDKMessage) => message.type === 'system' && message.subtype === 'init';

/** Runs an agent step as one Claude session of its own. Throws if `env` has an API key. */
export const createAgentExecutor = (options: AgentExecutorOptions): StepExecutor => {
  refuseApiKey(options.env);

  return {
    async *run(context) {
      const { job, step } = context;
      const workspace = await options.workspaceOf(job);
      const asking = createAsking(job.answers.at(-1));
      const { canUseTool } = asking;
      const activity = createActivity(workspace);
      let end: SDKResultMessage | undefined;
      for await (const message of openSession(options, { context, workspace, canUseTool })) {
        if (isInit(message) && message.session_id !== job.session) {
          yield { type: 'session', id: message.session_id };
        }
        yield* activity.take(message);
        if (message.type === 'result') {
          end = message;
          // Leaving the loop ends the process and whatever the agent left running.
          break;
        }
      }
      yield* activity.rest();
      invariant(end, 'The agent stopped without an answer');
      yield { type: 'usage', session: end.session_id, tokens: tokensOf(end) };
      const ask = asking.asked();
      yield ask === null ? endOf(end, step.definition.outcomes) : { type: 'waiting', ask };
    },
  };
};
