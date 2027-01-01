import type { Options } from '@anthropic-ai/claude-agent-sdk';
import { invariant } from '@leo/core/assert';
import type { AgentStep } from '@leo/core/step';

import { answerSchema } from './agentOutcome';
import type { Workspace } from './workspace';

const TOOLS = ['Bash', 'Read', 'Edit', 'Write', 'Grep', 'Glob'];

/** shortcut: a step's skill, MCP servers and integrations do nothing yet. M6 and M7 bring them. */
const instructionsOf = ({ id, instructions }: AgentStep): string => {
  invariant('prompt' in instructions, `"${id}" uses a skill, which Leo cannot run yet`);
  return instructions.prompt;
};

/** What a step tells its agent, and what the agent may do. Anything else is refused. */
export const agentOptions = (step: AgentStep, { dir, inputs }: Workspace): Options => ({
  model: step.model,
  cwd: dir,
  additionalDirectories: [inputs],
  systemPrompt: { type: 'preset', preset: 'claude_code', append: instructionsOf(step) },
  // Nothing in a repository may change how its agents run.
  settingSources: [],
  tools: TOOLS,
  permissionMode: 'dontAsk',
  allowedTools: [
    // `/**` is the clone, without its `.git`, and `//` starts an absolute path. Reading needs no rule.
    'Edit(/**)',
    `Edit(/${inputs}/**)`,
    ...step.access.commands.map((command) => `Bash(${command} *)`),
  ],
  outputFormat: { type: 'json_schema', schema: answerSchema(step.outcomes) },
});
