import { type Answer, ruleIn } from './ask';
import { invariant, must } from './assert';
import { messageProblem } from './controls';
import type { EventLog } from './eventLog';
import { itemFor } from './inbox';
import type { Job } from './job';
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
  /** Says something to the agent at work on a job. Throws if nobody would hear it. */
  readonly message: (jobId: string, text: string) => void;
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

export const ownerActions = ({ log, steps, runs }: Parts): OwnerActions => {
  const { record } = runs;
  const stop = (jobId: string): void => {
    if (isOver(jobState(log.eventsOf(jobId)))) return;
    // First, so that its step has no more to say.
    runs.abort(jobId);
    record({ jobId, type: 'stopped' });
  };
  return {
    stop,
    resolve: (itemId, answer) => {
      const { jobId, ask } = itemFor(log, itemId, answer);
      const job = jobState(log.eventsOf(jobId));
      const rule = ruleIn({ ask, answer });
      if (rule !== null) allowForGood(steps, job, rule);
      if (isStop(job, answer)) {
        stop(jobId);
        return;
      }
      record(structuredClone({ jobId, type: 'answered', answer }));
      runs.start(jobId);
    },
    message: (jobId, text) => {
      const problem = messageProblem(jobState(log.eventsOf(jobId)));
      invariant(problem === null, `Cannot say that to job ${jobId}: ${problem}`);
      record({ jobId, type: 'message', text });
    },
  };
};
