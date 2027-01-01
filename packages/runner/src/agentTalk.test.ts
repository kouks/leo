import type { SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { must } from '@leo/core/assert';
import type { StepContext } from '@leo/core/executor';
import { describe, expect, it, vi } from 'vitest';

import { INIT, message, result, reviewContext, runAgent, says } from './agentFixture';

const done = (summary: string) => result({ structured_output: { outcome: 'ok', summary } });
/** Claude Code gives a message back once the agent reads it. */
const replay = (sent: readonly SDKUserMessage[], index: number): SDKMessage =>
  message({ ...must(sent[index], 'Nothing was sent'), isReplay: true, session_id: 'abc' });

/** A step whose owner says these while it runs, and then no more. */
const told = async (...messages: readonly string[]): Promise<StepContext> => ({
  ...(await reviewContext()),
  messages: (async function* () {
    yield* await Promise.resolve(messages);
  })(),
});

/** A step that starts with what the owner said before. */
const before = async (session: string | null, ...messages: StepContext['job']['messages']) => {
  const context = await reviewContext();
  return { ...context, job: { ...context.job, session, messages } };
};

const arrived = (sent: readonly unknown[], count: number) =>
  vi.waitFor(() => {
    expect(sent).toHaveLength(count);
  });

describe('a message while the agent works', () => {
  it('goes into its session, and counts as read once the agent has it', async () => {
    const context = await told('/clear', 'And faster');
    const { events, session, options } = await runAgent(context, async function* (_options, sent) {
      yield* [INIT, says()];
      await arrived(sent, 3);
      yield* [replay(sent, 1), says({ type: 'text', text: 'Sure' }), replay(sent, 2)];
      yield done('Fine');
    });
    expect(options.extraArgs).toEqual({ 'replay-user-messages': null });
    // A bare `/clear` would be a command.
    expect(session.said.slice(1)).toEqual([
      'The owner says:\n/clear',
      'The owner says:\nAnd faster',
    ]);
    expect(events.map(({ event }) => event)).toEqual([
      { type: 'session', id: 'abc' },
      { type: 'read', messages: 1 },
      { type: 'output', text: 'Sure' },
      { type: 'read', messages: 1 },
      { type: 'usage', session: 'abc', tokens: 603 },
      { type: 'ended', outcome: 'ok', note: 'Fine' },
    ]);
  });

  it('gets a turn of its own when the last one was ending', async () => {
    const { events } = await runAgent(await told('Smaller'), async function* (_options, sent) {
      yield* [INIT, says()];
      await arrived(sent, 2);
      yield* [done('Big'), replay(sent, 1), done('Small')];
    });
    expect(events.map(({ event }) => event).slice(1)).toEqual([
      { type: 'read', messages: 1 },
      { type: 'usage', session: 'abc', tokens: 603 },
      { type: 'ended', outcome: 'ok', note: 'Small' },
    ]);
  });

  it('does not keep a session that failed', async () => {
    const run = runAgent(await told('Smaller'), async function* (_options, sent) {
      await arrived(sent, 2);
      yield result({ is_error: true, subtype: 'error_max_turns', errors: ['Too many turns'] });
      throw new Error('It went on');
    });
    await expect(run).rejects.toThrow('Too many turns');
  });
});

describe('a message from before', () => {
  const READ = { text: 'Use tabs', isRead: true };
  const UNREAD = { text: 'Smaller', isRead: false };

  it('comes with the first words to a session that goes on', async () => {
    const context = await before('abc', READ, UNREAD);
    const { session, events } = await runAgent(context, [INIT, says(), done('Fine')]);
    expect(session.said).toEqual([
      expect.stringMatching(/^You were stopped while .*the step\.\n\nThe owner says:\nSmaller$/s),
    ]);
    expect(events.map(({ event }) => event).slice(0, 2)).toEqual([
      { type: 'session', id: 'abc' },
      { type: 'read', messages: 1 },
    ]);
  });

  it('comes with the task to a new one', async () => {
    const { session } = await runAgent(await before(null, UNREAD), [INIT, says(), done('Fine')]);
    expect(session.said).toEqual([
      expect.stringMatching(/^Do the step .*\n\nThe owner says:\nSmaller$/s),
    ]);
    expect(session.said[0]).not.toContain('It holds for you too');
  });

  it('is told again to the one that takes over, read or not', async () => {
    const gone = result({ is_error: true, subtype: 'error_during_execution', num_turns: 0 });
    const context = await before('abc', READ, UNREAD);
    const { session } = await runAgent(context, async function* ({ resume }) {
      await Promise.resolve();
      yield* resume === undefined ? [INIT, says(), done('Fine')] : [gone];
    });
    expect(session.said[1]).toMatch(
      /It holds for you too, and goes before SPEC\.md .*\.\n\nThe owner says:\nUse tabs\n\nThe owner says:\nSmaller$/,
    );
  });
});
