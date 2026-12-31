import type { StepEvent } from './executor';
import type { Job } from './job';

/** `human`: a human step is up. `round_limit`: the step has no rounds left. */
export type WaitReason = 'human' | 'round_limit';

export type PauseReason = 'owner' | 'usage_limit';

/** Something that happened to a job. A step is named by its key in the template. */
export type JobEvent = { readonly jobId: string } & (
  | ({ readonly type: 'started' } & Pick<Job, 'template' | 'inputs'>)
  | { readonly type: 'step_started'; readonly step: string }
  | {
      readonly type: 'step_event';
      readonly step: string;
      readonly event: Exclude<StepEvent, { readonly type: 'ended' }>;
    }
  | { readonly type: 'step_ended'; readonly step: string; readonly outcome: string }
  | { readonly type: 'waiting'; readonly step: string; readonly reason: WaitReason }
  | { readonly type: 'paused'; readonly reason: PauseReason }
  /** Carries on after a wait or a pause. */
  | { readonly type: 'resumed' }
  | { readonly type: 'stopped' }
  | { readonly type: 'failed'; readonly reason: string }
  | { readonly type: 'done' }
);
