import type { Answer, Ask } from './ask';
import type { ChangeCount, CheckResult, StepReport } from './executor';
import type { Job, PauseReason, WaitReason } from './job';

/** Something that happened to a job. A step is named by its key in the template. */
export type JobEvent = { readonly jobId: string } &
  /** A job from before there were options has none. */
  (
    | ({ readonly type: 'started' } & Pick<Job, 'template' | 'inputs'> &
        Partial<Pick<Job, 'options'>>)
    /** The job entered the step. */
    | { readonly type: 'step_started'; readonly step: string }
    /** The step has to wait for one of the slots that agents share. */
    | { readonly type: 'step_queued'; readonly step: string }
    | { readonly type: 'slot_taken'; readonly step: string }
    /** Leo was off while the step was under way, and runs it again. */
    | { readonly type: 'step_restarted'; readonly step: string }
    | { readonly type: 'step_event'; readonly step: string; readonly event: StepReport }
    | {
        readonly type: 'step_ended';
        readonly step: string;
        readonly outcome: string;
        readonly note?: string;
        readonly checks?: readonly CheckResult[];
        readonly commit?: string;
        readonly changes?: ChangeCount;
        readonly spec?: string;
      }
    /** The job asks the owner something. It stays the job's last event until they answer. */
    | {
        readonly type: 'waiting';
        readonly step: string;
        readonly reason: WaitReason;
        readonly ask: Ask;
      }
    | { readonly type: 'answered'; readonly answer: Answer }
    /** The owner says something to the agent at work. */
    | { readonly type: 'message'; readonly text: string }
    | { readonly type: 'paused'; readonly reason: Exclude<PauseReason, 'usage_limit'> }
    /** The plan has no more to give before `until`, an ISO time. Leo goes on with the job then. */
    | { readonly type: 'paused'; readonly reason: 'usage_limit'; readonly until: string }
    /** Carries on after a pause. */
    | { readonly type: 'resumed' }
    | { readonly type: 'stopped' }
    /** The reason is `timeout` when the step took longer than the template lets it. */
    | { readonly type: 'failed'; readonly reason: string }
    | { readonly type: 'done' }
  );
