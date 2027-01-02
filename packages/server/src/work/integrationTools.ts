import type { StepContext } from '@leo/core/executor';
import type { Action, AgentTool } from '@leo/core/integration';
import type { Report } from '@leo/core/reports';
import type { LeoTool, ToolsOf } from '@leo/runner/leoTool';

import { callLine } from '../integrations/callLine';
import { performAction } from '../integrations/performAction';
import { CALL_MS, type Registry } from '../integrations/registry';

type About = {
  readonly integrations: Registry;
  /** The integration's id. */
  readonly server: string;
  readonly context: StepContext;
};

const inTime = ({ signal }: StepContext) => AbortSignal.any([signal, AbortSignal.timeout(CALL_MS)]);

/** Something to look up. */
const readTool = (
  { integrations, server, context }: About,
  { id, name, description, inputSchema, run }: AgentTool,
): LeoTool => ({
  ...{ server, id, description, inputSchema },
  run: async (input, report) => {
    // Each time anew: the owner may have switched it off in the meantime.
    const { integration, call } = integrations.open(server);
    await report({ type: 'output', ...callLine(integration.name, name, input) });
    return call((given) => run(input, given), inTime(context));
  },
});

/** Something that the agent asks for, and Leo does. */
const writeTool = (
  { integrations, server, context }: About,
  { id, description, inputSchema }: Action,
): LeoTool => ({
  ...{ server, id, description, inputSchema },
  run: async (parameters, report: Report) => {
    const signal = inTime(context);
    const wanted = { integration: server, action: id, parameters, context, signal, report };
    try {
      return await performAction(integrations, wanted);
    } catch (error) {
      await report({ type: 'output', text: `Not done: ${(error as Error).message}` });
      throw error;
    }
  },
});

/** What the integrations that are on give the agent of a step, as far as the step lets it. */
export const integrationTools =
  (integrations: Registry): ToolsOf =>
  (context) => {
    const { definition } = context.step;
    if (definition.type !== 'agent') return [];
    const { integrations: access } = definition.access;
    return integrations
      .list()
      .filter(({ id, isEnabled }) => isEnabled && (access[id] ?? 'off') !== 'off')
      .flatMap(({ id }) => {
        const { integration } = integrations.open(id);
        const about = { integrations, server: id, context };
        const actions = access[id] === 'read-write' ? integration.actions : [];
        return [
          ...integration.tools.map((tool) => readTool(about, tool)),
          ...actions.map((action) => writeTool(about, action)),
        ];
      });
  };
