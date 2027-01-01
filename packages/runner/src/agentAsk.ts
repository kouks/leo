import { isDeepStrictEqual } from 'node:util';

import type { CanUseTool } from '@anthropic-ai/claude-agent-sdk';
import type { Answered, Ask } from '@leo/core/ask';
import { z } from 'zod';

/** What an agent asks the owner for, and how it gets the answer. */

export const ASK_TOOL = 'AskUserQuestion';

/** The questions of a call to `AskUserQuestion`, with only what Leo reads. */
const QUESTIONS = z.object({
  questions: z.array(
    z.object({
      question: z.string(),
      options: z.array(z.object({ label: z.string(), description: z.string().optional() })),
    }),
  ),
});

/** shortcut: the owner picks one option, or types. An agent that lets them pick many gets no list. */
const questionOf = (input: unknown): Ask | null => {
  const [first, ...others] = QUESTIONS.parse(input).questions;
  if (first === undefined || others.length > 0) return null;
  const choices = first.options.map(({ label, description }) => ({
    id: label,
    label,
    ...(description !== undefined && { hint: description }),
  }));
  return { kind: 'question', prompt: first.question, choices, takesText: true };
};

const ALLOW = 'once';

const COMMAND = z.object({ command: z.string(), description: z.string().optional() });
const FILE = z.object({ file_path: z.string() });

const subjectOf = (tool: string, input: unknown): Pick<Ask, 'prompt' | 'code' | 'reason'> => {
  if (tool === 'Bash') {
    const { command, description } = COMMAND.parse(input);
    const reason = description !== undefined && { reason: description };
    return { prompt: 'Run this command?', code: command, ...reason };
  }
  if (tool === 'Read') return { prompt: 'Read this file?', code: FILE.parse(input).file_path };
  return { prompt: `Use the ${tool} tool?`, code: JSON.stringify(input, null, 2) };
};

const permissionOf = (tool: string, input: unknown): Ask => ({
  kind: 'permission',
  ...subjectOf(tool, input),
  choices: [
    { id: ALLOW, label: 'Allow once' },
    { id: 'deny', label: 'Deny' },
  ],
});

/** Whether the owner allowed this very call. Why the agent wants it may be in other words now. */
const isAllowed = (ask: Ask, { ask: asked, answer }: Answered): boolean =>
  asked.kind === 'permission' &&
  'choice' in answer &&
  answer.choice === ALLOW &&
  isDeepStrictEqual([ask.prompt, ask.code], [asked.prompt, asked.code]);

/** What Claude reads when Leo ends its session to ask. */
const STOPS = 'Leo asks the owner. The session stops here, and goes on once they have answered.';

const refuse = (message: string, interrupt: boolean) =>
  Promise.resolve({ behavior: 'deny' as const, message, interrupt });

/**
 * Stands between an agent and what it may not do by itself. A wait can be long, so the first thing
 * that needs the owner ends the session's turn. `answered` is what they said before this run.
 */
export const createAsking = (answered: Answered | undefined) => {
  let grant = answered;
  let asked: Ask | null = null;
  const canUseTool: CanUseTool = (tool, input) => {
    const ask = tool === ASK_TOOL ? questionOf(input) : permissionOf(tool, input);
    if (ask === null) return refuse('Ask one question at a time.', false);
    if (grant !== undefined && isAllowed(ask, grant)) {
      grant = undefined;
      return Promise.resolve({ behavior: 'allow', updatedInput: input });
    }
    asked ??= ask;
    return refuse(STOPS, true);
  };
  return {
    canUseTool,
    /** What the agent needs the owner for, or null. */
    asked: () => asked,
  };
};

const saidOf = ({ ask, answer }: Answered): string => {
  if ('text' in answer) return answer.text;
  const label = ask.choices.find(({ id }) => id === answer.choice)?.label ?? answer.choice;
  return answer.note === undefined ? label : `${label}. ${answer.note}`;
};

/** The message that a session goes on with once the owner has answered. */
export const answerMessage = (answered: Answered): string => {
  const { ask } = answered;
  if (ask.kind !== 'permission') {
    return `You asked the owner: ${ask.prompt}\nTheir answer: ${saidOf(answered)}\n\nCarry on with the step.`;
  }
  const about = `${ask.prompt}\n${ask.code}`;
  return isAllowed(ask, answered)
    ? `The owner allowed this once:\n${about}\n\nMake the very same call again, and carry on with the step.`
    : `The owner did not allow this:\n${about}\nTheir answer: ${saidOf(answered)}\n\nCarry on with the step without it.`;
};
