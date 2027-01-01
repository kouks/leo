import type { Answered, Ask } from '@leo/core/ask';
import type { Job } from '@leo/core/job';
import { describe, expect, it } from 'vitest';

import { INIT, result, reviewContext, runAgent, says } from './agentFixture';

const DONE = result({ structured_output: { outcome: 'ok', summary: 'Fine' } });
/** What Claude Code 2.1.358 sends at once when it has no such session. */
const GONE = result({
  subtype: 'error_during_execution',
  is_error: true,
  num_turns: 0,
  modelUsage: {},
  errors: ['No conversation found with session ID: abc'],
});

const INSTALL: Ask = {
  kind: 'permission',
  prompt: 'Run this command?',
  code: 'npm install left-pad',
  choices: [{ id: 'once', label: 'Allow once' }],
};
const ROWS: Ask = { kind: 'question', prompt: 'Which rows?', choices: [], takesText: true };
const ANSWERS: readonly Answered[] = [
  { ask: INSTALL, answer: { choice: 'once' } },
  { ask: ROWS, answer: { text: 'All' } },
];

/** A step that had begun when Leo stopped. */
const begun = async (job: Partial<Job>) => {
  const context = await reviewContext();
  return { ...context, job: { ...context.job, session: 'abc', ...job } };
};

const BACK =
  'Leo stopped while you were at work, and is back. See how far you came, and carry on with the step.';

describe('a step that had begun', () => {
  it('goes on with its session', async () => {
    const { options, session, events } = await runAgent(await begun({}), [INIT, says(), DONE]);
    expect(options.resume).toBe('abc');
    expect(session.said).toEqual([BACK]);
    expect(events.map(({ event }) => event.type)).toEqual(['session', 'usage', 'ended']);
  });

  it('does not hear the same answer twice', async () => {
    const context = await begun({ answer: null, answers: ANSWERS });
    const { session } = await runAgent(context, [DONE]);
    expect(session.said).toEqual([BACK]);
  });

  it('starts over when its session is gone, with all that the owner told it', async () => {
    const context = await begun({ answer: ANSWERS[1] ?? null, answers: ANSWERS });
    const resumed: unknown[] = [];
    const { session, events } = await runAgent(context, async function* ({ resume }) {
      resumed.push(resume);
      await Promise.resolve();
      yield* resume === undefined ? [INIT, says(), DONE] : [GONE];
    });
    expect(resumed).toEqual(['abc', undefined]);
    expect(events.map(({ event }) => event)).toEqual([
      { type: 'output', text: 'Its session is gone, so the step starts over' },
      { type: 'session', id: 'abc' },
      { type: 'usage', session: 'abc', tokens: 603 },
      { type: 'ended', outcome: 'ok', note: 'Fine' },
    ]);
    const [, task] = session.said;
    expect(task).toMatch(/^Do the step "Review", round 1\./);
    expect(task).toMatch(
      /This is what the owner told it\.\n\nThe owner allowed this once:\nRun this command\?\nnpm install left-pad\n\nYou asked the owner: Which rows\?\nTheir answer: All$/,
    );
  });

  it('fails when a new session cannot start either', async () => {
    await expect(runAgent(await begun({}), [GONE])).rejects.toThrow('No conversation found');
  });
});
