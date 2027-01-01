import type { Ask, JobInput, JobSummary, StepSummary } from '@leo/core/api';
import { must } from '@leo/core/assert';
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

/** The step a job would enter next, had it any rounds left. */
const nextOf = ({ template, currentStep, outcome }: Job): string =>
  template.steps[currentStep ?? '']?.next[outcome ?? ''] ?? '';

const askOf = (job: Job): Ask | null => {
  const { status, reason, currentStep, template } = job;
  if (status !== 'waiting') return null;
  if (reason === 'round_limit') {
    const rounds = `${nameOf(job, nextOf(job))} has had its ${template.limits.max_rounds} rounds`;
    return { kind: 'question', ask: `${rounds}. Give it another?` };
  }
  const { definition } = must(template.steps[currentStep ?? ''], `Job ${job.id} is in no step`).use;
  return definition.type === 'human'
    ? { kind: 'review', ask: definition.prompt }
    : { kind: 'question', ask: `${definition.name} has a question` };
};

export const summaryOf = ({ job, startedAt, tokens, last }: Progress): JobSummary => {
  const { id, status, currentStep, commit, template, rounds } = job;
  const [source = null] = inputsOf(job);
  return {
    id,
    status,
    currentStep,
    commit,
    name: source?.title ?? template.title,
    source,
    template: { name: template.name, title: template.title },
    round: Math.max(1, ...Object.values(rounds)),
    maxRounds: template.limits.max_rounds,
    waitingOn: askOf(job),
    tokens,
    startedAt,
    updatedAt: last.at,
    seq: last.seq,
  };
};
