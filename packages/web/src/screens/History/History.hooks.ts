import { useFinishedJobs } from '@/data/useLeo';
import { dayAndClock } from '@/jobs/clock';
import { statusOf } from '@/jobs/jobStatus';
import { useNow } from '@/jobs/useNow';
import { href } from '@/routes';

export const useHistory = () => {
  const { finished, loadOlder } = useFinishedJobs();
  const now = useNow();
  return {
    jobs:
      finished?.jobs.map((job) => ({
        id: job.id,
        name: job.name,
        source: job.source,
        template: { title: job.template.title, href: href('template', job.template.name) },
        ending: statusOf(job),
        rounds: job.round,
        finished: dayAndClock(job.updatedAt, now),
        href: href('job', job.id),
      })) ?? null,
    hasMore: finished?.hasMore ?? false,
    handleMore: loadOlder,
  };
};
