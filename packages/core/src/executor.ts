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

/** What a step says while it works. */
export type StepReport =
  | { readonly type: 'output'; readonly text: string; readonly code?: string }
  /** The Claude session an agent step runs in, each time it speaks for the first time in a run. */
  | { readonly type: 'session'; readonly id: string }
  /** The agent has read the next so many of the owner's messages. */
  | { readonly type: 'read'; readonly messages: number }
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

/** A run is over at its first `ended` or `waiting`. */
export type StepEvent =
  | StepReport
  /** The step needs the owner. It is run again once they answer, with what they said in `job.answer`. */
  | { readonly type: 'waiting'; readonly ask: Ask }
  | {
      readonly type: 'ended';
      readonly outcome: string;
      readonly note?: string;
      /** In the order of the step's commands. */
      readonly checks?: readonly CheckResult[];
      /** The last commit on the job's branch, as the engine fetched it. */
      readonly commit?: string;
      /** The spec that the step wrote, in Markdown. */
      readonly spec?: string;
    };

/** Runs one type of step. After a restart it may be run again for a step it had begun. */
export type StepExecutor = {
  readonly run: (context: StepContext) => AsyncIterable<StepEvent>;
};

export type Executors = Readonly<Record<Step['type'], StepExecutor>>;
