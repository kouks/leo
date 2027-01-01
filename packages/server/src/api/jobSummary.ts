import type { JobInput, JobSummary, StepSummary } from '@leo/core/api';
import type { Job, JobTemplate } from '@leo/core/job';

import type { Progress } from './progress';

export const stepsOf = ({ steps }: Pick<JobTemplate, 'steps'>): readonly StepSummary[] =>
  Object.entries(steps).map(([key, { use }]) => {
    const { name, type } = use.definition;
    return { key, name, type };
  });

/** A step's name for the owner. */
export const nameOf = ({ template }: Job, step: string): string =>
  template.steps[step]?.use.definition.name ?? step;

/** What the job was given, in the order of its template's inputs. */
export const inputsOf = ({
  template,
  inputs,
}: Pick<Job, 'template' | 'inputs'>): readonly JobInput[] =>
  Object.entries(template.inputs).flatMap(([name, { type }]) =>
    (inputs[name] ?? []).map(({ ref, title, url }) => ({
      type,
      ref,
      title,
      ...(url !== undefined && { url }),
    })),
  );

/** What the owner calls it. */
export const jobNameOf = (job: Job): string => inputsOf(job)[0]?.title ?? job.template.title;

export const summaryOf = ({ job, startedAt, tokens, last }: Progress): JobSummary => {
  const { id, status, currentStep, commit, template, rounds } = job;
  const [source = null] = inputsOf(job);
  return {
    id,
    status,
    currentStep,
    commit,
    name: jobNameOf(job),
    source,
    template: { name: template.name, title: template.title },
    round: Math.max(1, ...Object.values(rounds)),
    maxRounds: template.limits.max_rounds,
    waitingOn: job.ask && { kind: job.ask.kind, ask: job.ask.prompt },
    tokens: Object.values(tokens).reduce((sum, used) => sum + used, 0),
    startedAt,
    updatedAt: last.at,
    seq: last.seq,
  };
};
