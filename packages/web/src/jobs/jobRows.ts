import type { JobSummary, TemplateSummary } from '@leo/core/api';

import { href } from '@/routes';

import { ago } from './ago';
import type { AskRowProps } from './AskRow/AskRow';
import { dayAndClock } from './clock';
import { statusOf } from './jobStatus';
import type { ListedJob } from './listedJob';
import type { Known } from './properties';
import type { StageJob } from './stages';
import { usageOf } from './usage';

const stepsOf = (job: JobSummary, templates: readonly TemplateSummary[]) =>
  templates.find(({ name }) => name === job.template.name)?.steps ?? [];

/** A job in a template's matrix. */
export const stageJobOf = (job: JobSummary, { now }: Known): StageJob => ({
  ...job,
  number: Number(job.id),
  statusLabel: statusOf(job).label,
  updated: ago(job.updatedAt, now),
  href: href('job', job.id),
});

/** A job in a list. */
export const listedJobOf = (job: JobSummary, { templates, now }: Known): ListedJob => {
  const { id, name, status, source, template, currentStep } = job;
  const steps = stepsOf(job, templates);
  const place = steps.findIndex(({ key }) => key === currentStep);
  const step = steps[place];
  return {
    ...{ id, name, status, source },
    template: { title: template.title, href: href('template', template.name) },
    step: step === undefined ? null : { name: step.name, place: place + 1, of: steps.length },
    statusLabel: statusOf(job).label,
    rounds: `${job.round} of ${job.maxRounds}`,
    usage: usageOf(job.tokens),
    started: dayAndClock(job.startedAt, now),
    changed: ago(job.updatedAt, now),
    href: href('job', id),
  };
};

/** What the jobs want from the owner, oldest first. */
export const asksOf = (
  jobs: readonly JobSummary[],
  { templates, now }: Known,
): readonly (AskRowProps & { readonly id: string })[] =>
  jobs
    .toSorted((a, b) => a.seq - b.seq)
    .flatMap((job) => {
      if (job.waitingOn === null) return [];
      const step = stepsOf(job, templates).find(({ key }) => key === job.currentStep);
      return {
        ...job.waitingOn,
        id: job.id,
        where: step === undefined ? job.name : `${job.name} · ${step.name}`,
        ago: ago(job.updatedAt, now),
        href: href('job', job.id),
      };
    });
