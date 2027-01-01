import { isDeepStrictEqual } from 'node:util';

import { ALWAYS, type Answered, type Ask, ruleIn } from '@leo/core/ask';
import { z } from 'zod';

import { ruleOf } from './commandRule';

/** What an agent's call asks the owner, and what the agent hears of their answer. */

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

/**
 * Null when the call has more than one question.
 * shortcut: the owner picks one option, or types, also where the agent lets them pick many.
 */
export const questionOf = (input: unknown): Ask | null => {
  const [first, ...others] = QUESTIONS.parse(input).questions;
  if (first === undefined || others.length > 0) return null;
  const choices = first.options.map(({ label, description }) => ({
    id: label,
    label,
    ...(description !== undefined && { hint: description }),
  }));
  return { kind: 'question', prompt: first.question, choices, takesText: true };
};

const ONCE = 'once';

/** The input of `Bash`. */
export const COMMAND = z.object({ command: z.string(), description: z.string().optional() });

type Subject = Pick<Ask, 'prompt' | 'code' | 'reason' | 'rule'>;

const subjectOf = (tool: string, input: unknown): Subject => {
  if (tool === 'Bash') {
    const { command, description } = COMMAND.parse(input);
    const reason = description !== undefined && { reason: description };
    const rule = ruleOf(command);
    const always = rule !== null && { rule };
    return { prompt: 'Run this command?', code: command, ...reason, ...always };
  }
  return { prompt: `Use the ${tool} tool?`, code: JSON.stringify(input, null, 2) };
};

export const permissionOf = (tool: string, input: unknown): Ask => {
  const subject = subjectOf(tool, input);
  const { rule } = subject;
  const always = rule === undefined ? [] : [{ id: ALWAYS, label: `Always allow ${rule}` }];
  return {
    kind: 'permission',
    ...subject,
    choices: [{ id: ONCE, label: 'Allow once' }, ...always, { id: 'deny', label: 'Deny' }],
  };
};

/** Whether the owner allowed this very call. Why the agent wants it may be in other words now. */
export const isAllowed = (ask: Ask, { ask: asked, answer }: Answered): boolean =>
  asked.kind === 'permission' &&
  'choice' in answer &&
  [ONCE, ALWAYS].includes(answer.choice) &&
  isDeepStrictEqual([ask.prompt, ask.code], [asked.prompt, asked.code]);

const saidOf = ({ ask, answer }: Answered): string => {
  if ('text' in answer) return answer.text;
  const label = ask.choices.find(({ id }) => id === answer.choice)?.label ?? answer.choice;
  return answer.note === undefined ? label : `${label}. ${answer.note}`;
};

/** What the owner said to an ask, for its agent. */
export const told = (answered: Answered): string => {
  const { ask } = answered;
  if (ask.kind !== 'permission') {
    return `The owner was asked: ${ask.prompt}\nTheir answer: ${saidOf(answered)}`;
  }
  const about = `${ask.prompt}\n${ask.code}`;
  const rule = ruleIn(answered);
  if (rule !== null) return `The owner allowed this, and \`${rule}\` from now on:\n${about}`;
  return isAllowed(ask, answered)
    ? `The owner allowed this once:\n${about}`
    : `The owner did not allow this:\n${about}\nTheir answer: ${saidOf(answered)}`;
};

/** The message that a session goes on with once the owner has answered. */
export const answerMessage = (answered: Answered): string => {
  const next = isAllowed(answered.ask, answered)
    ? 'Make the very same call again, and carry on with the step.'
    : 'Carry on with the step.';
  return `${told(answered)}\n\n${next}`;
};
