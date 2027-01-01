import type { JobSummary, TemplateSummary } from '@leo/core/api';

import { useActiveJobs, useTemplates } from '@/data/useLeo';
import { ago } from '@/jobs/ago';
import { statusOf } from '@/jobs/jobStatus';
import type { StageJob } from '@/jobs/stages';
import { useNow } from '@/jobs/useNow';
import { href } from '@/routes';

/** What waits for the owner, oldest first. */
const asksOf = (jobs: readonly JobSummary[], templates: readonly TemplateSummary[], now: number) =>
  jobs
    .toSorted((a, b) => a.seq - b.seq)
    .flatMap(({ id, name, waitingOn, template, currentStep, updatedAt }) => {
      if (waitingOn === null) return [];
      const steps = templates.find((each) => each.name === template.name)?.steps;
      const step = steps?.find(({ key }) => key === currentStep)?.name;
      return {
        ...waitingOn,
        id,
        where: [name, step].filter(Boolean).join(' · '),
        ago: ago(updatedAt, now),
        href: href('job', id),
      };
    });

const rowOf = (job: JobSummary, now: number): StageJob => ({
  id: job.id,
  number: Number(job.id),
  name: job.name,
  source: job.source,
  status: job.status,
  statusLabel: statusOf(job).label,
  currentStep: job.currentStep,
  updated: ago(job.updatedAt, now),
  href: href('job', job.id),
});

export const useDashboard = () => {
  const templates = useTemplates();
  const jobs = useActiveJobs();
  const now = useNow();
  if (templates === null || jobs === null) return { isLoaded: false, asks: [], tables: [] };
  return {
    isLoaded: true,
    asks: asksOf(jobs, templates, now),
    // shortcut: a job shows only under a template that still exists. Show the rest too once
    // templates can be renamed or deleted.
    tables: templates.map(({ name, title, steps }) => ({
      name,
      title,
      href: href('template', name),
      steps,
      jobs: jobs.filter(({ template }) => template.name === name).map((job) => rowOf(job, now)),
    })),
  };
};
