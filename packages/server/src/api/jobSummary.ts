import type { JobInput, JobSummary, StepSummary } from '@leo/core/api';
import type { Job, JobTemplate } from '@leo/core/job';
import type { Step, StepRevision } from '@leo/core/step';

import type { Progress } from './progress';

/** A few words about a step. None about one that waits for the owner, or checks fixed rules. */
const aboutOf = (step: Step): string | undefined => {
  switch (step.type) {
    case 'agent':
      return step.model.charAt(0).toUpperCase() + step.model.slice(1);
    case 'script':
      return step.commands.map(({ name }) => name).join(', ');
    case 'action':
      return step.integration;
    case 'gate':
    case 'human':
      return undefined;
  }
};

export const stepOf = (
  key: string,
  { definition }: Pick<StepRevision, 'definition'>,
): StepSummary => {
  const { name, type } = definition;
  const about = aboutOf(definition);
  return { key, name, type, ...(about !== undefined && { about }) };
};

export const stepsOf = ({ steps }: Pick<JobTemplate, 'steps'>): readonly StepSummary[] =>
  Object.entries(steps).map(([key, { use }]) => stepOf(key, use));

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
  const inputs = inputsOf(job);
  const repository = inputs.find(({ type }) => type === 'github.repository');
  return {
    id,
    status,
    currentStep,
    commit,
    name: jobNameOf(job),
    source: inputs[0] ?? null,
    repository: repository?.title ?? null,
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
