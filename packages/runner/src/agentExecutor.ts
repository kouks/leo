import type { SDKResultMessage } from '@anthropic-ai/claude-agent-sdk';
import { invariant } from '@leo/core/assert';
import type { StepContext, StepEvent, StepExecutor } from '@leo/core/executor';

import { createActivity } from './agentActivity';
import { refuseApiKey } from './agentEnv';
import { endOf, isGone, tokensOf } from './agentOutcome';
import { createAsking } from './agentPermission';
import { openSession, type SessionOptions } from './agentSession';
import type { Workspace, WorkspaceOf } from './workspace';

export type AgentExecutorOptions = SessionOptions & { readonly workspaceOf: WorkspaceOf };

type Run = {
  readonly options: SessionOptions;
  readonly context: StepContext;
  readonly workspace: Workspace;
};

const turn = {
  /** One turn of the step's session. Returns false if the session is gone, so there was none. */
  async *run({ options, context, workspace }: Run): AsyncGenerator<StepEvent, boolean> {
    const { job, step } = context;
    const asking = createAsking(job, workspace);
    const { canUseTool } = asking;
    const activity = createActivity(workspace);
    let hasSpoken = false;
    let end: SDKResultMessage | undefined;
    for await (const message of openSession(options, { context, workspace, canUseTool })) {
      if (message.type === 'assistant' && !hasSpoken) {
        hasSpoken = true;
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
    if (job.session !== null && isGone(end)) return false;
    yield { type: 'usage', session: end.session_id, tokens: tokensOf(end) };
    const ask = asking.asked();
    yield ask === null ? endOf(end, step.definition.outcomes) : { type: 'waiting', ask };
    return true;
  },
};

/** Runs an agent step as one Claude session of its own. Throws if `env` has an API key. */
export const createAgentExecutor = (options: AgentExecutorOptions): StepExecutor => {
  refuseApiKey(options.env);

  return {
    async *run(context) {
      const workspace = await options.workspaceOf(context.job);
      const isOver = yield* turn.run({ options, context, workspace });
      if (isOver) return;
      yield { type: 'output', text: 'Its session is gone, so the step starts over' };
      const job = { ...context.job, session: null };
      yield* turn.run({ options, context: { ...context, job }, workspace });
    },
  };
};
