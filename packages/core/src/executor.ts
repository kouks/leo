import type { Ask } from './ask';
import type { Job } from './job';
import type { Step, StepRevision } from './step';

export type StepContext = {
  readonly job: Job;
  readonly step: StepRevision;
  /** 1 on the first entry into the step. */
  readonly round: number;
  /** What the step before had to say, such as why it sent the job back. */
  readonly note: string | null;
  readonly signal: AbortSignal;
  /** What the owner says while the step runs. What they said before is in `job.messages`. */
  readonly messages: AsyncIterable<string>;
};

/** What is known of the owner's Claude plan, as an agent was told. */
export type PlanUsage = {
  /** The share of its limit that was used, from 0 to 1. Null when nobody said. */
  readonly used: number | null;
  /** When the limit resets, as an ISO time. */
  readonly resetsAt: string;
  /** Whether nothing is left until then. */
  readonly isReached: boolean;
};

/** What a step says while it works. */
export type StepReport =
  | { readonly type: 'output'; readonly text: string; readonly code?: string }
  /** Leo is about to write to an outside service. */
  | {
      readonly type: 'writing';
      /** "Linear" */
      readonly service: string;
      /** "Comment" */
      readonly action: string;
      readonly parameters: Readonly<Record<string, unknown>>;
    }
  /** The Claude session an agent step runs in, each time it speaks for the first time in a run. */
  | { readonly type: 'session'; readonly id: string }
  /** The agent has read the next so many of the owner's messages. */
  | { readonly type: 'read'; readonly messages: number }
  /** What an agent was told of the owner's Claude plan. */
  | { readonly type: 'plan'; readonly usage: PlanUsage }
  /** What a session has used so far, over all of its runs. */
  | { readonly type: 'usage'; readonly session: string; readonly tokens: number };

/** What became of one command of a script step. */
export type CheckResult = {
  /** The command's name: "Lint". */
  readonly name: string;
  /** 0 when it passed. */
  readonly exitCode: number;
  readonly durationMs: number;
  /** The end of what it printed. */
  readonly output: string;
};

/** How much was changed, in files and in lines. */
export type ChangeCount = {
  readonly files: number;
  readonly added: number;
  readonly removed: number;
};

/** A run is over at its first `ended`, `waiting` or `limited`. */
export type StepEvent =
  | StepReport
  /** The step needs the owner. It is run again once they answer, with what they said in `job.answer`. */
  | { readonly type: 'waiting'; readonly ask: Ask }
  /** The owner's plan has no more to give before `until`, an ISO time. The step is run again then. */
  | { readonly type: 'limited'; readonly until: string }
  | {
      readonly type: 'ended';
      readonly outcome: string;
      readonly note?: string;
      /** In the order of the step's commands. */
      readonly checks?: readonly CheckResult[];
      /** The last commit on the job's branch, as the engine fetched it. */
      readonly commit?: string;
      /** What it changed since the commit that the job had before, if it did. */
      readonly changes?: ChangeCount;
      /** The spec that the step wrote, in Markdown. */
      readonly spec?: string;
    };

/** Runs one type of step. After a restart it may be run again for a step it had begun. */
export type StepExecutor = {
  readonly run: (context: StepContext) => AsyncIterable<StepEvent>;
};

export type Executors = Readonly<Record<Step['type'], StepExecutor>>;
