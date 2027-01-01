import { type Answer, type InboxItem, ruleIn } from './ask';
import { must } from './assert';
import type { EventLog, LoggedEvent } from './eventLog';
import type { Executors } from './executor';
import { itemFor, openItems } from './inbox';
import type { Job, JobTemplate } from './job';
import { createJobRuns } from './jobRuns';
import { isOver, jobState } from './jobState';
import { STOP } from './nextTransition';
import type { RecordEvent } from './runJob';
import { allowCommands } from './step';
import type { StepLibrary } from './stepLibrary';
import type { Template } from './template';

export type EngineOptions = {
  readonly log: EventLog;
  readonly steps: Pick<StepLibrary, 'resolveStep' | 'saveStep'>;
  readonly executors: Executors;
  /** How many agent steps may run at once. */
  readonly agentSlots?: number;
};

export type Engine = {
  /** Starts a job and returns its id. The job runs on in the background. */
  readonly startJob: (template: Template, inputs: Job['inputs']) => string;
  /** Carries on with every job in the log that was running when Leo stopped. */
  readonly resume: () => void;
  /** Stops a job for good, and ends its step if one runs. Does nothing to a job that is over. */
  readonly stop: (jobId: string) => void;
  /** What waits for the owner, oldest first. */
  readonly inbox: () => readonly InboxItem[];
  /** Answers an item, and its job carries on. Throws if it is not open or the answer doesn't fit. */
  readonly resolve: (itemId: string, answer: Answer) => void;
  /** The ids of the jobs that wait for an agent slot, first in line first. */
  readonly queue: () => readonly string[];
  /** Resolves once every job is over or halted. */
  readonly idle: () => Promise<void>;
  /** Ends the steps that run and resolves once they have. Their jobs carry on with `resume`. */
  readonly close: () => Promise<void>;
};

const snapshot = (template: Template, { resolveStep }: EngineOptions['steps']): JobTemplate => ({
  ...template,
  steps: Object.fromEntries(
    Object.entries(template.steps).map(([key, { use, next }]) => [
      key,
      { use: resolveStep(use), next },
    ]),
  ),
});

/** Lets later jobs run these commands in the job's step too: they start with its newest revision. */
const allowForGood = (library: EngineOptions['steps'], job: Job, rule: string): void => {
  const { id } = must(job.template.steps[job.currentStep ?? ''], `Job ${job.id} is in no step`).use;
  const { definition } = library.resolveStep({ id, tag: 'latest' });
  library.saveStep(allowCommands(definition, [rule]));
};

/** Whether the owner gives up on a job that is out of rounds. */
const isStop = ({ reason }: Job, answer: Answer): boolean =>
  reason === 'round_limit' && 'choice' in answer && answer.choice === STOP;

const IN_LINE = { running: 0, queued: 1, neither: 2 } as const;

const placeInLine = ({ queued, currentStep, outcome }: Job): keyof typeof IN_LINE => {
  if (queued) return 'queued';
  return currentStep !== null && outcome === null ? 'running' : 'neither';
};

/** Every job, in the order they get slots after a restart: running steps, then the queue as it was. */
const inLine = (events: readonly LoggedEvent[]): readonly Job[] =>
  [...Map.groupBy(events, ({ jobId }) => jobId).values()]
    .map((own) => ({ job: jobState(own), last: own.at(-1)?.seq ?? 0 }))
    .sort((a, b) => IN_LINE[placeInLine(a.job)] - IN_LINE[placeInLine(b.job)] || a.last - b.last)
    .map(({ job }) => job);

/** A job as it is when Leo starts. A step that was under way is marked as run again. */
const restarted = (job: Job, record: RecordEvent): Job => {
  const { id: jobId, status, currentStep: step } = job;
  return status === 'running' && step !== null && placeInLine(job) === 'running'
    ? record(job, { jobId, type: 'step_restarted', step })
    : job;
};

export const createEngine = (options: EngineOptions): Engine => {
  const { log, steps } = options;
  const runs = createJobRuns(options);
  const { record } = runs;
  const stop = (jobId: string): void => {
    const job = jobState(log.eventsOf(jobId));
    if (isOver(job)) return;
    // First, so that its step has no more to say.
    runs.abort(jobId);
    record(job, { jobId, type: 'stopped' });
  };

  return {
    startJob: (template, inputs) => {
      const jobId = String(log.jobCount() + 1);
      const started = { type: 'started', template: snapshot(template, steps), inputs } as const;
      runs.start(record(undefined, structuredClone({ jobId, ...started })));
      return jobId;
    },
    resume: () => {
      // shortcut: reads the whole log. Keep a table of unfinished jobs once that slows the start.
      for (const job of inLine(log.eventsSince(0))) {
        if (!runs.has(job.id)) runs.start(restarted(job, record));
      }
    },
    stop,
    inbox: () => openItems(log),
    resolve: (itemId, answer) => {
      const { jobId, ask } = itemFor(log, itemId, answer);
      const job = jobState(log.eventsOf(jobId));
      const rule = ruleIn({ ask, answer });
      if (rule !== null) allowForGood(steps, job, rule);
      if (isStop(job, answer)) stop(jobId);
      else runs.start(record(job, structuredClone({ jobId, type: 'answered', answer })));
    },
    queue: runs.queue,
    idle: runs.idle,
    close: runs.close,
  };
};
