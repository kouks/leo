import type { SDKResultMessage } from '@anthropic-ai/claude-agent-sdk';
import type { StepEvent } from '@leo/core/executor';
import { z } from 'zod';

/** A JSON Schema document. */
type JsonSchema = Readonly<Record<string, unknown>>;

const ANSWER = (outcomes: readonly string[]) =>
  z.strictObject({
    outcome: z.enum(outcomes).describe('How the step ended.'),
    summary: z
      .string()
      .describe('One to three sentences for the next step: what you did, or what has to change.'),
  });

/** What an agent's last answer has to look like. The Agent SDK reads JSON Schema draft 7. */
export const answerSchema = (outcomes: readonly string[]): JsonSchema =>
  z.toJSONSchema(ANSWER(outcomes), { target: 'draft-7' });

/** What a session used, across its models. What it read from the cache it had sent before. */
export const tokensOf = ({ modelUsage }: Pick<SDKResultMessage, 'modelUsage'>): number =>
  Object.values(modelUsage).reduce(
    (sum, { inputTokens, cacheCreationInputTokens, outputTokens }) =>
      sum + inputTokens + cacheCreationInputTokens + outputTokens,
    0,
  );

/** Whether the session that was to go on is not there any more. Claude Code finds out at once. */
export const isGone = ({ subtype, num_turns }: SDKResultMessage): boolean =>
  subtype === 'error_during_execution' && num_turns === 0;

/** How a session's result ends the step. Throws if the session failed or named no outcome. */
export const endOf = (result: SDKResultMessage, outcomes: readonly string[]): StepEvent => {
  if (result.subtype !== 'success') {
    throw new Error(`The agent stopped: ${result.errors.join(' ') || result.subtype}`);
  }
  // An API error, such as a refused token, is a "success" with the error as its text.
  if (result.is_error) throw new Error(`The agent stopped: ${result.result}`);
  const answer = ANSWER(outcomes).safeParse(result.structured_output);
  if (!answer.success) throw new Error('The agent ended without one of the outcomes');
  return { type: 'ended', outcome: answer.data.outcome, note: answer.data.summary };
};
