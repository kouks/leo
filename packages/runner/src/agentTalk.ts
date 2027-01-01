import { randomUUID, type UUID } from 'node:crypto';
import { readdirSync } from 'node:fs';

import type { SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import type { StepContext, StepReport } from '@leo/core/executor';

import { answerMessage } from './agentAsk';
import { agentTask, ownersWords } from './agentTask';
import type { Workspace } from './workspace';

/** For a session that was cut short at its work. */
const CARRY_ON =
  'You were stopped while you were at work. See how far you came, and carry on with the step.';

const unreadOf = ({ job }: Pick<StepContext, 'job'>): readonly string[] =>
  job.messages.filter(({ isRead }) => !isRead).map(({ text }) => text);

/** What Leo says first in a run. It has everything that the session does not know yet. */
const openingOf = (context: StepContext, workspace: Workspace): string => {
  const { session, answer } = context.job;
  if (session === null) {
    const files = readdirSync(workspace.inputs).sort();
    return agentTask(context, { ...workspace, files });
  }
  const back = answer === null ? CARRY_ON : answerMessage(answer);
  return [back, ...unreadOf(context).map(ownersWords)].join('\n\n');
};

const userMessage = (content: string, uuid: UUID): SDKUserMessage => ({
  type: 'user',
  uuid,
  parent_tool_use_id: null,
  message: { role: 'user', content },
});

const read = (messages: number): readonly StepReport[] =>
  messages === 0 ? [] : [{ type: 'read', messages }];

/** Leo's side of a session: the task, and then whatever the owner says while the agent works. */
export const createTalk = (context: StepContext, workspace: Workspace) => {
  /** What was sent and not read yet. */
  const sent: UUID[] = [];
  let hasSpoken = false;
  return {
    says: {
      async *[Symbol.asyncIterator]() {
        yield userMessage(openingOf(context, workspace), randomUUID());
        for await (const text of context.messages) {
          const uuid = randomUUID();
          sent.push(uuid);
          yield userMessage(ownersWords(text), uuid);
        }
      },
    },
    /** What a message from the session tells of how far the agent has listened. */
    heard: (message: SDKMessage): readonly StepReport[] => {
      // An error is Claude Code's own, and not the agent speaking.
      if (message.type === 'assistant' && message.error === undefined && !hasSpoken) {
        hasSpoken = true;
        const session = { type: 'session', id: message.session_id } as const;
        return [session, ...read(unreadOf(context).length)];
      }
      // Claude Code sends each message back at the moment that it gives it to the agent.
      if (message.type !== 'user' || !('isReplay' in message)) return [];
      return read(sent.splice(0, sent.indexOf(message.uuid) + 1).length);
    },
    /** Whether the agent has more to read, and so takes another turn. */
    hasMore: () => sent.length > 0,
  };
};
