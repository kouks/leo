import { type Answer, ruleIn } from './ask';
import { invariant, must } from './assert';
import { type Control, controlProblems } from './controls';
import type { EventLog } from './eventLog';
import { itemFor } from './inbox';
import type { Job, PauseReason } from './job';
import type { JobRuns } from './jobRuns';
import { isOver, jobState } from './jobState';
import { STOP } from './nextTransition';
import { allowCommands } from './step';
import type { StepLibrary } from './stepLibrary';

/** What the owner can do to a job that is there. */
export type OwnerActions = {
  /** Stops a job for good, and ends its step if one runs. Does nothing to a job that is over. */
  readonly stop: (jobId: string) => void;
  /** Answers an item, and its job carries on. Throws if it is not open or the answer doesn't fit. */
  readonly resolve: (itemId: string, answer: Answer) => void;
  /**
   * Says something to the agent at work on a job, or to one that was paused, which hears it once it
   * goes on. Throws if nobody would hear it.
   */
  readonly message: (jobId: string, text: string) => void;
  /** Ends the step that runs, and keeps the job where it is. Throws if it cannot be paused. */
  readonly pause: (jobId: string) => void;
  /** The same for a job with an agent at work. Throws if there is none. */
  readonly interrupt: (jobId: string) => void;
  /** Goes on with a paused job: an agent with its session, and any other step from its start. */
  readonly resume: (jobId: string) => void;
};

type Parts = {
  readonly log: EventLog;
  readonly steps: Pick<StepLibrary, 'resolveStep' | 'saveStep'>;
  readonly runs: JobRuns;
};

/** Lets later jobs run these commands in the job's step too: they start with its newest revision. */
const allowForGood = (library: Parts['steps'], job: Job, rule: string): void => {
  const { id } = must(job.template.steps[job.currentStep ?? ''], `Job ${job.id} is in no step`).use;
  const { definition } = library.resolveStep({ id, tag: 'latest' });
  library.saveStep(allowCommands(definition, [rule]));
};

/** Whether the owner gives up on a job that is out of rounds. */
const isStop = ({ reason }: Job, answer: Answer): boolean =>
  reason === 'round_limit' && 'choice' in answer && answer.choice === STOP;

/** How the owner steers a job. */
const jobControls = ({ log, runs }: Parts): Pick<OwnerActions, Control> => {
  const { record } = runs;
  const check = (jobId: string, control: Control): void => {
    const problem = controlProblems(jobState(log.eventsOf(jobId)))[control];
    invariant(problem === null, `Cannot ${control} job ${jobId}: ${problem}`);
  };
  const pauseFor = (jobId: string, reason: Exclude<PauseReason, 'usage_limit'>): void => {
    runs.abort(jobId);
    record({ jobId, type: 'paused', reason });
  };
  return {
    stop: (jobId) => {
      if (isOver(jobState(log.eventsOf(jobId)))) return;
      // First, so that its step has no more to say.
      runs.abort(jobId);
      record({ jobId, type: 'stopped' });
    },
    pause: (jobId) => {
      check(jobId, 'pause');
      pauseFor(jobId, 'owner');
    },
    interrupt: (jobId) => {
      check(jobId, 'interrupt');
      pauseFor(jobId, 'interrupt');
    },
    resume: (jobId) => {
      check(jobId, 'resume');
      record({ jobId, type: 'resumed' });
      runs.start(jobId);
    },
    message: (jobId, text) => {
      check(jobId, 'message');
      record({ jobId, type: 'message', text });
    },
  };
};

export const ownerActions = (parts: Parts): OwnerActions => {
  const { log, steps, runs } = parts;
  const controls = jobControls(parts);
  return {
    ...controls,
    resolve: (itemId, answer) => {
      const { jobId, ask } = itemFor(log, itemId, answer);
      const job = jobState(log.eventsOf(jobId));
      const rule = ruleIn({ ask, answer });
      if (rule !== null) allowForGood(steps, job, rule);
      if (isStop(job, answer)) {
        controls.stop(jobId);
        return;
      }
      runs.record(structuredClone({ jobId, type: 'answered', answer }));
      runs.start(jobId);
    },
  };
};
