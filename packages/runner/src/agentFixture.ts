import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { must } from '@leo/core/assert';
import { all, INPUTS, setup, TEMPLATE } from '@leo/core/engineFixture';
import type { StepContext, StepEvent } from '@leo/core/executor';

import { createAgentExecutor } from './agentExecutor';

/** What the agent executor's tests share. */

export const WORKSPACE = { dir: '/jobs/1/work', home: '/jobs/1/home' };
export const LEO_ENV = { PATH: '/bin', HOME: '/home/owner', GH_TOKEN: 'secret' };

/** What a real job gives its first review: the built-in step and a note from the checks. */
export const reviewContext = async (): Promise<StepContext> => {
  const contexts: StepContext[] = [];
  const engine = setup().engine(
    all(async function* (context) {
      contexts.push(context);
      const outcome = must(context.step.definition.outcomes[0], 'No outcomes');
      yield await Promise.resolve({ type: 'ended', outcome, note: 'All 12 tests pass' });
    }),
  );
  engine.startJob(TEMPLATE, INPUTS);
  await engine.idle();
  return must(
    contexts.find(({ step }) => step.id === 'review'),
    'The job had no review',
  );
};

/** A message with only the fields Leo reads. */
export const message = (fields: Readonly<Record<string, unknown>>): SDKMessage =>
  fields as unknown as SDKMessage;

export const INIT = message({ type: 'system', subtype: 'init', session_id: 'abc' });

export const result = (fields: Readonly<Record<string, unknown>>): SDKMessage =>
  message({ type: 'result', subtype: 'success', is_error: false, ...fields });

type StubSession = { options?: Options; said: unknown[]; isOver: boolean };

/** Runs the step in a session that sends `messages`, and keeps what the session was given. */
export const runAgent = async (context: StepContext, messages: readonly SDKMessage[]) => {
  const session: StubSession = { said: [], isOver: false };
  const sdk = {
    async *query(given: { prompt: AsyncIterable<SDKUserMessage>; options: Options }) {
      session.options = given.options;
      for await (const said of given.prompt) session.said.push(said.message.content);
      try {
        yield* messages;
      } finally {
        session.isOver = true;
      }
    },
  };
  const executor = createAgentExecutor({
    env: LEO_ENV,
    token: 'claude-token',
    workspaceOf: () => WORKSPACE,
    query: (given) => sdk.query(given),
  });
  const events: { readonly event: StepEvent; readonly sessionIsOver: boolean }[] = [];
  for await (const event of executor.run(context)) {
    events.push({ event, sessionIsOver: session.isOver });
  }
  return { events, session, options: must(session.options, 'No session was started') };
};
