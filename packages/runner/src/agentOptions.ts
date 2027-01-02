import type { Options } from '@anthropic-ai/claude-agent-sdk';
import { invariant } from '@leo/core/assert';
import type { AgentStep } from '@leo/core/step';

import { ASK_TOOL } from './agentAsk';
import { answerSchema } from './agentOutcome';
import type { Workspace } from './workspace';

const TOOLS = ['Bash', 'Read', 'Edit', 'Write', 'Grep', 'Glob', ASK_TOOL];

/** shortcut: a step cannot use a skill yet. M7 brings them. */
const instructionsOf = ({ id, instructions, access }: AgentStep): string => {
  invariant('prompt' in instructions, `"${id}" uses a skill, which Leo cannot run yet`);
  const allowed = ['commands that only read', ...access.commands.map((name) => `\`${name}\``)];
  return [
    instructions.prompt,
    `You may run these without asking: ${allowed.join(', ')}. Any other command waits for the owner, who may be away for hours, so use one only when the step cannot do without it, alone in its call. You are in the clone already, so leave out \`cd\`.`,
    `You can ask the owner a question with ${ASK_TOOL}, one at a time. Ask only what you cannot find out yourself.`,
  ].join('\n\n');
};

/** What a step tells its agent, and what the agent may do. Anything else is for the owner to allow. */
export const agentOptions = (
  step: AgentStep,
  { dir, inputs }: Workspace,
  servers: NonNullable<Options['mcpServers']>,
): Options => ({
  model: step.model,
  cwd: dir,
  additionalDirectories: [inputs],
  systemPrompt: { type: 'preset', preset: 'claude_code', append: instructionsOf(step) },
  // Nothing in a repository may change how its agents run.
  settingSources: [],
  tools: TOOLS,
  // Edits, `mkdir`, `rm` and the like are free in the clone and the inputs folder, but not in `.git`.
  permissionMode: 'acceptEdits',
  allowedTools: step.access.commands.map((command) => `Bash(${command} *)`),
  mcpServers: servers,
  // And no others, wherever they may be set up.
  strictMcpConfig: true,
  // Tells when the agent reads a message: it may be long after Leo sent it.
  extraArgs: { 'replay-user-messages': null },
  outputFormat: { type: 'json_schema', schema: answerSchema(step.outcomes) },
});
