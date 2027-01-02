import type { z } from 'zod';

/** What every call into an integration gets from the engine. */
export type IntegrationContext = {
  /** The integration's tokens and settings, in the shape of its `configSchema`. */
  readonly config: Readonly<Record<string, unknown>>;
  readonly signal: AbortSignal;
};

/** Something that was found in its service. */
export type FoundInput = {
  /** `LIN-482` */
  readonly ref: string;
  readonly title: string;
  /** Its page in the service. */
  readonly url?: string;
};

/** What a job was given. */
export type ResolvedInput = FoundInput & {
  /** What it said when the job started. Every step reads it in a file. */
  readonly markdown?: string;
};

/** How Leo's own git gets a repository from its service. None of it reaches an agent. */
export type GitSource = {
  /** `https://github.com/acme/web`, without a name or a password. */
  readonly url: string;
  /** What git asks for credentials, as its `credential.helper` setting has it. */
  readonly credentialHelper: string;
  /** What that helper needs in its environment besides Leo's own. */
  readonly env?: Readonly<Record<string, string>>;
};

/** Something a job can take as input, such as a ticket. */
export type InputType = {
  /** The name templates use: `linear.ticket`. */
  readonly id: string;
  /** The name the UI shows: "Ticket". */
  readonly name: string;
  /** Whether the owner knows one by its ID, and types that: a ticket. The others they pick. */
  readonly isTyped?: boolean;
  /** Null when the service has nothing by that reference. */
  readonly resolve: (ref: string, context: IntegrationContext) => Promise<FoundInput | null>;
  /** What fits the owner's words best, best first. */
  readonly search: (query: string, context: IntegrationContext) => Promise<readonly FoundInput[]>;
  /** Its content as Markdown. Something without any, such as a repository, leaves this out. */
  readonly snapshot?: (input: FoundInput, context: IntegrationContext) => Promise<string>;
  /** For a repository that a job can work in. */
  readonly gitSource?: (ref: string, context: IntegrationContext) => Promise<GitSource>;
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

export type ActionContext = IntegrationContext & {
  /**
   * A UUID of this write. It is the same when Leo asks for the same write again after a restart, so
   * an action can tell what it already did.
   */
  readonly key: string;
  /** Tells the owner how it is going, in a line. */
  readonly say: (text: string) => Promise<void>;
};

/** A write to the outside service. Only the engine calls it. */
export type Action = Omit<AgentTool, 'run'> & {
  readonly outcomes: readonly string[];
  /** Resolves to one of `outcomes`. */
  readonly run: (
    parameters: Readonly<Record<string, unknown>>,
    context: ActionContext,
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
