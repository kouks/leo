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
};

/** What a step says while it works. */
export type StepReport =
  | { readonly type: 'output'; readonly text: string; readonly code?: string }
  /** The Claude session an agent step runs in. */
  | { readonly type: 'session'; readonly id: string };

/** A run is over at its first `ended` or `waiting`. */
export type StepEvent =
  | StepReport
  /** The step needs the owner. It is run again once the job carries on. */
  | { readonly type: 'waiting' }
  | { readonly type: 'ended'; readonly outcome: string; readonly note?: string };

/** Runs one type of step. After a restart it may be run again for a step it had begun. */
export type StepExecutor = {
  readonly run: (context: StepContext) => AsyncIterable<StepEvent>;
};

export type Executors = Readonly<Record<Step['type'], StepExecutor>>;
