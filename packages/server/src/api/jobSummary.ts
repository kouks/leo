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
}: Omit<Given, 'template'> & {
  readonly template: Pick<JobTemplate, 'inputs'>;
}): readonly JobInput[] =>
  Object.entries(template.inputs).flatMap(([name, { type }]) =>
    (inputs[name] ?? []).map(({ ref, title, url }) => ({
      type,
      ref,
      title,
      ...(url !== undefined && { url }),
    })),
  );

type Given = Pick<Job, 'inputs'> & {
  readonly template: Pick<JobTemplate, 'title' | 'inputs'>;
};

/** What the job is about: the first thing it can't do without. */
const sourceOf = (job: Given): JobInput | null => {
  const needed = Object.entries(job.template.inputs).filter(([, { required }]) => required);
  const template = { ...job.template, inputs: Object.fromEntries(needed) };
  return inputsOf({ ...job, template })[0] ?? inputsOf(job)[0] ?? null;
};

/** What the owner calls it. */
export const jobNameOf = (job: Given): string => sourceOf(job)?.title ?? job.template.title;

/** The type of the input that a job works in. */
export const REPOSITORY = 'github.repository';

/** Where it works. */
export const repositoryOf = (job: Given): JobInput | undefined =>
  inputsOf(job).find(({ type }) => type === REPOSITORY);

export const summaryOf = ({ job, startedAt, tokens, last }: Progress): JobSummary => {
  const { id, status, currentStep, commit, template, rounds } = job;
  return {
    id,
    status,
    currentStep,
    commit,
    name: jobNameOf(job),
    source: sourceOf(job),
    repository: repositoryOf(job)?.title ?? null,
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
