import type { SDKResultMessage } from '@anthropic-ai/claude-agent-sdk';
import { invariant } from '@leo/core/assert';
import type { StepContext, StepEvent, StepExecutor } from '@leo/core/executor';
import { createReports } from '@leo/core/reports';

import { createActivity } from './agentActivity';
import { refuseApiKey } from './agentEnv';
import { endOf, isGone, tokensOf } from './agentOutcome';
import { createAsking } from './agentPermission';
import { createPlanWatch } from './agentPlan';
import { openSession, type SessionOptions } from './agentSession';
import { createTalk } from './agentTalk';
import type { Workspace, WorkspaceOf } from './workspace';

export type AgentExecutorOptions = SessionOptions & { readonly workspaceOf: WorkspaceOf };

type Run = {
  readonly options: SessionOptions;
  readonly context: StepContext;
  readonly workspace: Workspace;
};

const turn = {
  /** One run of the step's session. Returns false if the session is gone, so there was none. */
  async *run({ options, context, workspace }: Run): AsyncGenerator<StepEvent, boolean> {
    const { job, step } = context;
    const asking = createAsking(job, workspace);
    const { canUseTool } = asking;
    const talk = createTalk(context, workspace);
    const activity = createActivity(workspace);
    const plan = createPlanWatch();
    const reports = createReports();
    let end: SDKResultMessage | undefined;
    const opening = { context, workspace, prompt: talk.says, canUseTool, ...reports };
    for await (const next of reports.among(openSession(options, opening))) {
      if ('report' in next) {
        yield next.report;
        continue;
      }
      const { item: message } = next;
      yield* plan.heard(message);
      yield* talk.heard(message);
      yield* activity.take(message);
      if (message.type !== 'result') continue;
      end = message;
      // Leaving the loop ends the process and whatever the agent left running.
      if (message.is_error || !talk.hasMore()) break;
    }
    yield* activity.rest();
    invariant(end, 'The agent stopped without an answer');
    if (job.session !== null && isGone(end)) return false;
    yield { type: 'usage', session: end.session_id, tokens: tokensOf(end) };
    const last = (): StepEvent => {
      const ask = asking.asked();
      if (ask !== null) return { type: 'waiting', ask };
      return plan.limitAt(end) ?? endOf(end, step.definition.outcomes);
    };
    yield last();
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
