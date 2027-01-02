import type {
  Action,
  ActionContext,
  AgentTool,
  Integration,
  IntegrationContext,
} from '@leo/core/integration';
import { prettifyError, type z } from 'zod';

/** All that an integration needs of Leo: it does not import core. */
export type {
  Action,
  ActionContext,
  AgentTool,
  FoundInput,
  GitSource,
  InputType,
  Integration,
  IntegrationContext,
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

type Typed<Kind, Schema extends z.ZodObject, Result, Context = IntegrationContext> = Omit<
  Kind,
  'inputSchema' | 'run'
> & {
  readonly inputSchema: Schema;
  readonly run: (input: z.output<Schema>, context: Context) => Promise<Result>;
};

/** An input that does not fit is explained to whoever sent it: an agent can try again. */
const readInput = <Schema extends z.ZodObject>(schema: Schema, input: unknown) => {
  const { success, data, error } = schema.safeParse(input);
  if (!success) throw new Error(prettifyError(error));
  return data;
};

/** A tool that gets its input as `inputSchema` reads it. An input that doesn't fit is an error. */
export const defineTool = <Schema extends z.ZodObject>(
  tool: Typed<AgentTool, Schema, string>,
): AgentTool => ({
  ...tool,
  run: async (input, context) => tool.run(readInput(tool.inputSchema, input), context),
});

/** The same for an action, which ends with one of its own outcomes. */
export const defineAction = <Schema extends z.ZodObject, const Outcomes extends readonly string[]>(
  action: Typed<Omit<Action, 'outcomes'>, Schema, NoInfer<Outcomes>[number], ActionContext> & {
    readonly outcomes: Outcomes;
  },
): Action => ({
  ...action,
  run: async (parameters, context) =>
    action.run(readInput(action.inputSchema, parameters), context),
});
