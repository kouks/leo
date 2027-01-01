type StepBase = {
  /** The slug templates refer to: `your-review`. */
  readonly id: string;
  /** The name the UI shows: "Your review". */
  readonly name: string;
  /** The named results the step can end with. */
  readonly outcomes: readonly string[];
};

/** With `read-write` the agent may request a write; the engine performs it. */
export type IntegrationAccess = 'off' | 'read' | 'read-write';

export type AgentAccess = {
  /** By integration id. */
  readonly integrations: Readonly<Record<string, IntegrationAccess>>;
  /** Extra servers by name, each in the Agent SDK's own config format. */
  readonly mcpServers: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly commands: readonly string[];
};

/** Runs one Claude session. */
export type AgentStep = StepBase & {
  readonly type: 'agent';
  readonly model: string;
  readonly instructions: { readonly prompt: string } | { readonly skill: string };
  readonly access: AgentAccess;
};

/** One shell command, under the name the UI shows: "Lint". */
export type ScriptCommand = { readonly name: string; readonly run: string };

/** Runs shell commands, one after another. A failure does not stop the ones after it. */
export type ScriptStep = StepBase & {
  readonly type: 'script';
  readonly commands: readonly ScriptCommand[];
  /**
   * The outcome for each exit code. Without it, 0 is `pass` and anything else is `fail`. The step's
   * own exit code is the first that is not 0.
   */
  readonly exitCodes?: Readonly<Record<number, string>>;
};

type Rule = { readonly enabled: boolean };
type PathRule = Rule & { readonly globs: readonly string[] };

export type GateRules = {
  readonly sensitivePaths: PathRule;
  readonly migrations: PathRule;
  readonly ciWorkflows: PathRule;
  readonly dependencies: Rule;
  readonly removedTests: Rule;
  readonly diffSize: Rule & { readonly maxLines: number };
};

/** Evaluates fixed rules in engine code. */
export type GateStep = StepBase & {
  readonly type: 'gate';
  readonly rules: GateRules;
  /** Whether a fresh agent also looks. It can raise the risk, never lower it. */
  readonly secondOpinion: boolean;
};

/** Calls one action of one integration. */
export type ActionStep = StepBase & {
  readonly type: 'action';
  readonly integration: string;
  readonly action: string;
  readonly parameters: Readonly<Record<string, unknown>>;
};

/** Waits for the owner. */
export type HumanStep = StepBase & {
  readonly type: 'human';
  readonly prompt: string;
};

export type Step = AgentStep | ScriptStep | GateStep | ActionStep | HumanStep;

/** One saved edit of a step. It never changes. */
export type StepRevision = {
  /** The step's id. */
  readonly id: string;
  readonly revision: number;
  readonly definition: Step;
};

/** How a template names a step. The tag is `latest`, `rN` for revision N, or a named tag. */
export type StepRef = { readonly id: string; readonly tag: string };

/** A named pointer to a revision. */
export type StepTag = StepRef & { readonly revision: number };

/** The step with more commands that its agent may run without asking. Only an agent has any. */
export const allowCommands = (step: Step, commands: readonly string[]): Step => {
  if (step.type !== 'agent') return step;
  const { access } = step;
  return {
    ...step,
    access: { ...access, commands: [...new Set([...access.commands, ...commands])] },
  };
};

export const STEP_REF = /^([^@\s]+)(?:@([^@\s]+))?$/;

/** Reads `build@r7`. Without a tag it means `latest`. */
export const parseStepRef = (text: string): StepRef => {
  const [, id, tag = 'latest'] = STEP_REF.exec(text) ?? [];
  if (id === undefined) throw new Error(`Not a step reference: ${JSON.stringify(text)}`);
  return { id, tag };
};

/** Writes the tag out even when it is `latest`. */
export const formatStepRef = ({ id, tag }: StepRef): string => `${id}@${tag}`;
