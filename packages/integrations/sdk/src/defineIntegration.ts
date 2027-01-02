import type { Action, AgentTool, Integration, IntegrationContext } from '@leo/core/integration';
import type { z } from 'zod';

/** All that an integration needs of Leo: it does not import core. */
export type {
  Action,
  AgentTool,
  InputType,
  Integration,
  IntegrationContext,
  ResolvedInput,
} from '@leo/core/integration';

/** One text per token or setting. `configFields.ts` has the kinds. */
type ConfigSchema = z.ZodObject<Readonly<Record<string, z.ZodType<string | undefined>>>>;

/** The ids of its inputs are without its own: `ticket`, and templates name it `linear.ticket`. */
export const defineIntegration = ({
  inputs,
  ...integration
}: Integration & { readonly configSchema: ConfigSchema }): Integration => ({
  ...integration,
  inputs: inputs.map((input) => ({ ...input, id: `${integration.id}.${input.id}` })),
});

type Typed<Kind, Schema extends z.ZodObject, Result> = Omit<Kind, 'inputSchema' | 'run'> & {
  readonly inputSchema: Schema;
  readonly run: (input: z.output<Schema>, context: IntegrationContext) => Promise<Result>;
};

/** A tool that gets its input as `inputSchema` reads it. An input that doesn't fit is an error. */
export const defineTool = <Schema extends z.ZodObject>(
  tool: Typed<AgentTool, Schema, string>,
): AgentTool => ({
  ...tool,
  run: async (input, context) => tool.run(tool.inputSchema.parse(input), context),
});

/** The same for an action, which ends with one of its own outcomes. */
export const defineAction = <Schema extends z.ZodObject, const Outcomes extends readonly string[]>(
  action: Typed<Omit<Action, 'outcomes'>, Schema, NoInfer<Outcomes>[number]> & {
    readonly outcomes: Outcomes;
  },
): Action => ({
  ...action,
  run: async (parameters, context) => action.run(action.inputSchema.parse(parameters), context),
});
