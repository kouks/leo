import type { StepEvent } from './executor';
import type { Job, PauseReason, WaitReason } from './job';

/** Something that happened to a job. A step is named by its key in the template. */
export type JobEvent = { readonly jobId: string } & (
  | ({ readonly type: 'started' } & Pick<Job, 'template' | 'inputs'>)
  | { readonly type: 'step_started'; readonly step: string }
  | {
      readonly type: 'step_event';
      readonly step: string;
      readonly event: Extract<StepEvent, { readonly type: 'output' }>;
    }
  | {
      readonly type: 'step_ended';
      readonly step: string;
      readonly outcome: string;
      readonly note?: string;
    }
  | { readonly type: 'waiting'; readonly step: string; readonly reason: WaitReason }
  | { readonly type: 'paused'; readonly reason: PauseReason }
  /** Carries on after a wait or a pause. */
  | { readonly type: 'resumed' }
  | { readonly type: 'stopped' }
  | { readonly type: 'failed'; readonly reason: string }
  | { readonly type: 'done' }
);
