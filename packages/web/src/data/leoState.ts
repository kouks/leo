import type { JobDetail, JobMessage, JobSummary, TemplateSummary } from '@leo/core/api';
import type { JobStatus } from '@leo/core/job';

/** `lost` comes back by itself. `expired` needs the owner to open a new link. */
export type Connection = 'connecting' | 'live' | 'lost' | 'expired';

/** What the web knows. It is null until Leo has answered. */
export type LeoState = {
  readonly connection: Connection;
  readonly templates: readonly TemplateSummary[] | null;
  /** The jobs that are not finished, newest first. */
  readonly jobs: readonly JobSummary[] | null;
  /** The jobs on screen, by id. */
  readonly details: Readonly<Record<string, JobDetail | 'missing'>>;
};

export const EMPTY: LeoState = {
  connection: 'connecting',
  templates: null,
  jobs: null,
  details: {},
};

const ACTIVE: ReadonlySet<JobStatus> = new Set(['running', 'waiting', 'paused']);

const withSummary = (jobs: readonly JobSummary[], job: JobSummary): readonly JobSummary[] => {
  const known = jobs.find(({ id }) => id === job.id);
  if (known !== undefined && known.seq >= job.seq) return jobs;
  if (!ACTIVE.has(job.status)) return jobs.filter(({ id }) => id !== job.id);
  return known === undefined ? [job, ...jobs] : jobs.map((each) => (each === known ? job : each));
};

const withNews = (detail: JobDetail, { job, activity, spec }: JobMessage): JobDetail =>
  detail.summary.seq >= job.seq
    ? detail
    : {
        ...detail,
        summary: job,
        activity: activity === null ? detail.activity : [activity, ...detail.activity],
        spec: spec ?? detail.spec,
      };

/** The state after a message. What the message is not about stays the same object. */
export const applyMessage = (state: LeoState, message: JobMessage): LeoState => {
  const { jobs, details } = state;
  const detail = details[message.job.id];
  return {
    ...state,
    jobs: jobs && withSummary(jobs, message.job),
    details:
      detail === undefined || detail === 'missing'
        ? details
        : { ...details, [message.job.id]: withNews(detail, message) },
  };
};
