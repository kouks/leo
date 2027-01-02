import { createSdkMcpServer, type Options, tool } from '@anthropic-ai/claude-agent-sdk';
import type { Report } from '@leo/core/reports';
import type { AgentAccess } from '@leo/core/step';

import type { LeoTool } from './leoTool';

type Servers = NonNullable<Options['mcpServers']>;

/** Claude Code puts longer results in a file, which the agent may not read. */
const MAX_TEXT = 50_000;
const CUT = '\n\n(Cut here: it is too long.)';

const answer = (text: string, isError = false) => ({
  content: [
    {
      type: 'text' as const,
      text: text.length > MAX_TEXT ? text.slice(0, MAX_TEXT - CUT.length) + CUT : text,
    },
  ],
  isError,
});

const serverOf = (name: string, tools: readonly LeoTool[], report: Report) =>
  createSdkMcpServer({
    name,
    // The agent sees them from the start, and not only once it searches for a tool.
    alwaysLoad: true,
    tools: tools.map(({ id, description, inputSchema, run }) =>
      tool(id, description, inputSchema.shape, async (input) => {
        try {
          return answer(await run(input, report));
        } catch (error) {
          return answer((error as Error).message, true);
        }
      }),
    ),
  });

/** What an agent can reach besides its clone. Leo's own tools run here, and not where the agent is. */
export const agentServers = (
  { mcpServers }: Pick<AgentAccess, 'mcpServers'>,
  tools: readonly LeoTool[],
  report: Report,
): Servers => ({
  // The step has them in the SDK's own format, and Claude Code checks it.
  ...(mcpServers as Servers),
  ...Object.fromEntries(
    [...Map.groupBy(tools, ({ server }) => server)].map(([name, all]) => [
      name,
      serverOf(name, all, report),
    ]),
  ),
});
