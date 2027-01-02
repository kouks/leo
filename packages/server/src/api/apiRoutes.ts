import type { JobDiff, NewJob, TemplateSummary } from '@leo/core/api';
import type { Job } from '@leo/core/job';
import { jobState } from '@leo/core/jobState';
import type { StepLibrary } from '@leo/core/stepLibrary';

import type { CommitRange } from '../git/jobClones';
import type { Routes } from '../http/httpServer';
import { sendJson } from '../http/reply';
import { readJson } from '../http/request';
import { readTemplate, templateNames } from '../leo';
import { NEW_JOB } from '../work/newJob';
import { type ControlOptions, controlRoutes } from './controlRoutes';
import { rangeOf } from './diffRange';
import { streamEvents } from './eventStream';
import { type InboxOptions, inboxRoutes } from './inboxRoutes';
import { type IntegrationOptions, integrationRoutes } from './integrationRoutes';
import { createJobBoard, type JobBoard } from './jobBoard';
import { detailOf } from './jobDetail';
import { eventsOf } from './jobEvents';
import { stepOf } from './jobSummary';
import { type ViewOptions, viewRoutes } from './viewRoutes';

const templatesWith = ({ resolveStep }: Pick<StepLibrary, 'resolveStep'>) =>
  templateNames().map((file): TemplateSummary => {
    const { name, title, steps } = readTemplate(file);
    return {
      name,
      title,
      steps: Object.entries(steps).map(([key, { use }]) => stepOf(key, resolveStep(use))),
    };
  });

export type ApiOptions = InboxOptions &
  ControlOptions &
  IntegrationOptions &
  ViewOptions & {
    readonly steps: StepLibrary;
    /** Returns the job's id. Throws a `Refusal` if it cannot start. */
    readonly startJob: (job: NewJob) => string;
    /** What a job changed between two commits of its own. */
    readonly diffOf: (job: Job, range: CommitRange) => Promise<JobDiff>;
  };

const leoRoutes = ({ steps, integrations }: ApiOptions, board: JobBoard): Routes => ({
  '/api/health': ({ response }) => {
    sendJson(response, 200, { ok: true });
  },
  '/api/events': (exchange) => {
    streamEvents(exchange, { board, integrations });
  },
  '/api/templates': ({ response }) => {
    sendJson(response, 200, templatesWith(steps));
  },
  '/api/usage': ({ response }) => {
    sendJson(response, 200, board.plan());
  },
});

const jobRoutes = ({ log, startJob, diffOf }: ApiOptions, board: JobBoard): Routes => {
  return {
    '/api/jobs': ({ response, url }) => {
      const isFinished = url.searchParams.get('finished') === 'true';
      sendJson(response, 200, isFinished ? board.finished() : board.active());
    },
    'POST /api/jobs': async ({ request, response }) => {
      sendJson(response, 201, { id: startJob(await readJson(request, NEW_JOB)) });
    },
    '/api/jobs/:id': ({ response, params }) => {
      sendJson(response, 200, detailOf(eventsOf(log, params['id'])));
    },
    '/api/jobs/:id/diff': async ({ response, params, url }) => {
      const events = eventsOf(log, params['id']);
      const range = rangeOf(events, url.searchParams.get('run'));
      const none: JobDiff = { files: [], isCut: false };
      sendJson(response, 200, range === null ? none : await diffOf(jobState(events), range));
    },
  };
};

/** What the web can ask. The answers' types are in core's `api.ts`. */
export const apiRoutes = (options: ApiOptions): Routes => {
  const board = createJobBoard(options.log);
  return {
    ...leoRoutes(options, board),
    ...jobRoutes(options, board),
    ...inboxRoutes(options),
    ...controlRoutes(options),
    ...viewRoutes(options),
    ...integrationRoutes(options),
  };
};
