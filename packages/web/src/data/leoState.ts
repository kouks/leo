import type {
  JobDetail,
  JobDiff,
  JobMessage,
  JobSummary,
  SavedView,
  StreamMessage,
  TemplateSummary,
} from '@leo/core/api';
import type { PlanUsage } from '@leo/core/executor';
import type { IntegrationSummary } from '@leo/core/integrationApi';
import type { JobStatus } from '@leo/core/job';

/** `lost` comes back by itself. `expired` needs the owner to open a new link. */
export type Connection = 'connecting' | 'live' | 'lost' | 'expired';

/** What the web knows. It is null until Leo has answered. */
export type LeoState = {
  readonly connection: Connection;
  readonly templates: readonly TemplateSummary[] | null;
  /** The jobs that are not finished, newest first. */
  readonly jobs: readonly JobSummary[] | null;
  /** The jobs that are, the last to finish first. */
  readonly finished: readonly JobSummary[] | null;
  /** The views that the owner saved, in their order. */
  readonly views: readonly SavedView[] | null;
  /** What Leo can connect to. */
  readonly integrations: readonly IntegrationSummary[] | null;
  /** The jobs on screen, by id. */
  readonly details: Readonly<Record<string, JobDetail | 'missing'>>;
  /** Where the owner's Claude plan stands, as the last agent was told. Null when nobody knows. */
  readonly plan: PlanUsage | null;
  /** What one job changed. Null until somebody looks at it. */
  readonly diff: { readonly jobId: string; readonly changes: JobDiff | 'failed' } | null;
  /** What runs of steps changed, by the `seq` of the line that ended each. */
  readonly runDiffs: Readonly<Record<number, JobDiff | 'failed'>>;
};

export const EMPTY: LeoState = {
  connection: 'connecting',
  templates: null,
  jobs: null,
  finished: null,
  views: null,
  integrations: null,
  details: {},
  plan: null,
  diff: null,
  runDiffs: {},
};

const ACTIVE: ReadonlySet<JobStatus> = new Set(['running', 'waiting', 'paused']);

const withSummary = (jobs: readonly JobSummary[], job: JobSummary): readonly JobSummary[] => {
  const known = jobs.find(({ id }) => id === job.id);
  if (known !== undefined && known.seq >= job.seq) return jobs;
  if (!ACTIVE.has(job.status)) return jobs.filter(({ id }) => id !== job.id);
  return known === undefined ? [job, ...jobs] : jobs.map((each) => (each === known ? job : each));
};

const withFinished = (finished: readonly JobSummary[], job: JobSummary): readonly JobSummary[] =>
  ACTIVE.has(job.status) || finished.some(({ id }) => id === job.id)
    ? finished
    : [job, ...finished];

const withNews = (
  detail: JobDetail,
  { job, item, controls, unread, activity }: JobMessage,
): JobDetail =>
  detail.summary.seq >= job.seq
    ? detail
    : {
        ...detail,
        summary: job,
        item,
        controls,
        unread,
        activity: activity === null ? detail.activity : [activity, ...detail.activity],
      };

/** The state after a message. What the message is not about stays the same object. */
export const applyMessage = (state: LeoState, message: StreamMessage): LeoState => {
  if (message.type === 'integrations') return { ...state, integrations: message.integrations };
  const { jobs, finished, details } = state;
  const detail = details[message.job.id];
  return {
    ...state,
    jobs: jobs && withSummary(jobs, message.job),
    finished: finished && withFinished(finished, message.job),
    plan: message.plan ?? state.plan,
    details:
      detail === undefined || detail === 'missing'
        ? details
        : { ...details, [message.job.id]: withNews(detail, message) },
  };
};
