/** A JSON Schema document. */
export type JsonSchema = Readonly<Record<string, unknown>>;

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
  readonly resolve: (ref: string, context: IntegrationContext) => Promise<ResolvedInput>;
  /** The input's content as Markdown. */
  readonly snapshot: (input: ResolvedInput, context: IntegrationContext) => Promise<string>;
};

/** A read-only helper for agents. It runs in the engine, and the agent sees only the result. */
export type AgentTool = {
  readonly id: string;
  readonly description: string;
  readonly inputSchema: JsonSchema;
  readonly run: (
    input: Readonly<Record<string, unknown>>,
    context: IntegrationContext,
  ) => Promise<string>;
};

/** A write to the outside service. Only the engine calls it. */
export type Action = {
  readonly id: string;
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
  readonly inputs: readonly InputType[];
  readonly tools: readonly AgentTool[];
  readonly actions: readonly Action[];
  readonly configSchema: JsonSchema;
};
