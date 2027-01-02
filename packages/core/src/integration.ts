import type { z } from 'zod';

/** What every call into an integration gets from the engine. */
export type IntegrationContext = {
  /** The integration's tokens and settings, in the shape of its `configSchema`. */
  readonly config: Readonly<Record<string, unknown>>;
  readonly signal: AbortSignal;
};

/** A reference that was found in its service. */
export type ResolvedInput = {
  /** `LIN-482` */
  readonly ref: string;
  readonly title: string;
  /** Its page in the service. */
  readonly url?: string;
  /** What it says, as every step of the job reads it. */
  readonly markdown?: string;
};

/** Something a job can take as input, such as a ticket. */
export type InputType = {
  /** The name templates use: `linear.ticket`. */
  readonly id: string;
  /** The name the UI shows: "Ticket". */
  readonly name: string;
  readonly resolve: (ref: string, context: IntegrationContext) => Promise<ResolvedInput>;
  /** The input's content as Markdown. */
  readonly snapshot: (input: ResolvedInput, context: IntegrationContext) => Promise<string>;
};

/** A read-only helper for agents. It runs in the engine, and the agent sees only the result. */
export type AgentTool = {
  /** `search` */
  readonly id: string;
  readonly name: string;
  /** For the agent. */
  readonly description: string;
  readonly inputSchema: z.ZodObject;
  readonly run: (
    input: Readonly<Record<string, unknown>>,
    context: IntegrationContext,
  ) => Promise<string>;
};

/** A write to the outside service. Only the engine calls it. */
export type Action = Omit<AgentTool, 'run'> & {
  readonly outcomes: readonly string[];
  /** Resolves to one of `outcomes`. */
  readonly run: (
    parameters: Readonly<Record<string, unknown>>,
    context: IntegrationContext,
  ) => Promise<string>;
};

/** A module that connects one outside service. */
export type Integration = {
  /** `linear` */
  readonly id: string;
  /** The name the UI shows: "Linear". */
  readonly name: string;
  readonly inputs: readonly InputType[];
  readonly tools: readonly AgentTool[];
  readonly actions: readonly Action[];
  /** Its tokens and settings: one text each. The SDK's `secret` marks those nobody may see. */
  readonly configSchema: z.ZodObject;
  /** Proves with one cheap call that the config works. Throws if it does not, and says why. */
  readonly check?: (context: IntegrationContext) => Promise<void>;
};
