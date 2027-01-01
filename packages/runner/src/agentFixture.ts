import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { must } from '@leo/core/assert';
import type { StepContext, StepEvent } from '@leo/core/executor';
import { expect, vi } from 'vitest';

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

/** What an agent says, a block at a time. */
export const says = (...content: readonly unknown[]) =>
  message({ type: 'assistant', session_id: 'abc', message: { content } });

const USAGE = {
  'claude-opus-5-6': {
    inputTokens: 10,
    cacheCreationInputTokens: 500,
    cacheReadInputTokens: 9000,
    outputTokens: 90,
  },
  'claude-haiku-5-5': {
    inputTokens: 1,
    cacheCreationInputTokens: 0,
    cacheReadInputTokens: 0,
    outputTokens: 2,
  },
};

export const result = (fields: Readonly<Record<string, unknown>>): SDKMessage =>
  message({
    type: 'result',
    subtype: 'success',
    is_error: false,
    session_id: 'abc',
    modelUsage: USAGE,
    ...fields,
  });

type StubSession = { options?: Options; said: unknown[]; isOver: boolean };

/** What a session sends: the same every time, or what comes of its options and of what it is sent. */
type Play =
  | readonly SDKMessage[]
  | ((options: Options, sent: readonly SDKUserMessage[]) => AsyncIterable<SDKMessage>);

/** A stand-in for the Agent SDK, and what it was given. */
const stubOf = (play: Play) => {
  const session: StubSession = { said: [], isOver: false };
  const listen = async (prompt: AsyncIterable<SDKUserMessage>, sent: SDKUserMessage[]) => {
    for await (const said of prompt) {
      sent.push(said);
      session.said.push(said.message.content);
    }
  };
  const sdk = {
    async *query(given: { prompt: AsyncIterable<SDKUserMessage>; options: Options }) {
      session.options = given.options;
      const sent: SDKUserMessage[] = [];
      void listen(given.prompt, sent);
      await vi.waitFor(() => {
        expect(sent).not.toHaveLength(0);
      });
      try {
        yield* typeof play === 'function' ? play(given.options, sent) : play;
      } finally {
        session.isOver = true;
      }
    },
  };
  return { session, sdk };
};

/** Runs the step in a stand-in for a session, and keeps what the session was given. */
export const runAgent = async (
  context: StepContext,
  play: Play,
  onEvent: (event: StepEvent) => unknown = () => undefined,
) => {
  const { session, sdk } = stubOf(play);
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
      onEvent(event);
    }
  } finally {
    rmSync(inputs, { recursive: true });
  }
  return { events, session, inputs, options: must(session.options, 'No session was started') };
};
