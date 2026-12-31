import type { Job } from './job';
import type { StepRevision } from './step';

export type StepContext = {
  readonly job: Job;
  readonly step: StepRevision;
  /** 1 on the first entry into the step. */
  readonly round: number;
  /** What the owner or an earlier step said when it sent the job back. */
  readonly note?: string;
  readonly signal: AbortSignal;
};

/** `ended` comes last, exactly once. */
export type StepEvent =
  | { readonly type: 'output'; readonly text: string }
  | { readonly type: 'ended'; readonly outcome: string };

/** Runs one type of step. The engine gets one per type, so tests can pass fakes. */
export type StepExecutor = {
  readonly run: (context: StepContext) => AsyncIterable<StepEvent>;
};
