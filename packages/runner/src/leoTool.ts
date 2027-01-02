import type { StepContext } from '@leo/core/executor';
import type { AgentTool } from '@leo/core/integration';
import type { Report } from '@leo/core/reports';

/** A tool that an agent calls and Leo runs, outside the agent's container. */
export type LeoTool = Pick<AgentTool, 'id' | 'description' | 'inputSchema'> & {
  /** The server that the agent finds it on: `linear`. */
  readonly server: string;
  /** What it throws is read by the agent, so there must be no secret in it. */
  readonly run: (input: Readonly<Record<string, unknown>>, report: Report) => Promise<string>;
};

/** The tools that a step's agent has besides Claude Code's own. */
export type ToolsOf = (context: StepContext) => readonly LeoTool[];
