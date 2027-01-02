import path from 'node:path';

import type { CanUseTool } from '@anthropic-ai/claude-agent-sdk';
import type { Ask } from '@leo/core/ask';
import type { Job } from '@leo/core/job';

import { ASK_TOOL, COMMAND, isAllowed, permissionOf, questionOf } from './agentAsk';
import type { Workspace } from './workspace';

const READS: readonly string[] = ['Read', 'Grep', 'Glob'];

/** `cd` at the start of a command, and the folder it goes to. */
const CD = /^\s*cd\s+(["']?)(?<to>[^"'\s;&|]+)\1/;

/** Why a call is not worth the owner's time, for the agent. Null when it is. */
const needless = (tool: string, input: unknown, dir: string): string | null => {
  if (READS.includes(tool)) return 'You can read only the clone and the inputs folder.';
  if (tool !== 'Bash') return null;
  // Claude Code asks about harmless commands too when they follow a `cd`.
  const to = CD.exec(COMMAND.parse(input).command)?.groups?.['to'];
  const isThere = to !== undefined && path.resolve(dir, to) === dir;
  return isThere ? 'You are in the clone already. Make the call again without `cd`.' : null;
};

/** What Claude reads when Leo ends its turn to ask. */
const STOPS = 'Leo asks the owner. The session stops here, and goes on once they have answered.';

const allow = (input: Record<string, unknown>) =>
  Promise.resolve({ behavior: 'allow' as const, updatedInput: input });

const refuse = (message: string, interrupt: boolean) =>
  Promise.resolve({ behavior: 'deny' as const, message, interrupt });

/**
 * Stands between an agent and what it may not do by itself. A wait can be long, so the first thing
 * that needs the owner ends the session's turn. `answer` is what they said before this run.
 */
export const createAsking = ({ answer }: Pick<Job, 'answer'>, { dir }: Pick<Workspace, 'dir'>) => {
  let grant = answer;
  let asked: Ask | null = null;
  const canUseTool: CanUseTool = (tool, input) => {
    // The only servers in a session are those that its step gives it.
    if (tool.startsWith('mcp__')) return allow(input);
    const reason = needless(tool, input, dir);
    if (reason !== null) return refuse(reason, false);
    const ask = tool === ASK_TOOL ? questionOf(input) : permissionOf(tool, input);
    if (ask === null) return refuse('Ask one question at a time.', false);
    if (grant !== null && isAllowed(ask, grant)) {
      grant = null;
      return allow(input);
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
