import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { must } from '@leo/core/assert';
import type { StepContext, StepEvent } from '@leo/core/executor';

import { createAgentExecutor } from './agentExecutor';
import { contextAt, LEO_ENV } from './stepFixture';

/** What the agent executor's tests share. */

export const WORKSPACE = { dir: '/jobs/1/work', home: '/jobs/1/home', base: 'abc123' };

/** The step that the agent's tests run. */
export const reviewContext = () => contextAt('review');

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
  const inputs = mkdtempSync(path.join(tmpdir(), 'leo-inputs-'));
  for (const file of ['ticket.md', 'SPEC.md']) writeFileSync(path.join(inputs, file), '');
  const executor = createAgentExecutor({
    env: LEO_ENV,
    readToken: () => 'claude-token',
    workspaceOf: () => Promise.resolve({ ...WORKSPACE, inputs }),
    claudePath: '/opt/claude',
    query: (given) => sdk.query(given),
  });
  const events: { readonly event: StepEvent; readonly sessionIsOver: boolean }[] = [];
  try {
    for await (const event of executor.run(context)) {
      events.push({ event, sessionIsOver: session.isOver });
    }
  } finally {
    rmSync(inputs, { recursive: true });
  }
  return { events, session, inputs, options: must(session.options, 'No session was started') };
};
