import type { JobDiff, NewJob, TemplateSummary } from '@leo/core/api';
import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job } from '@leo/core/job';
import { jobState } from '@leo/core/jobState';
import type { StepLibrary } from '@leo/core/stepLibrary';

import type { Routes } from '../http/httpServer';
import { sendJson } from '../http/reply';
import { readJson, Refusal } from '../http/request';
import { readTemplate, templateNames } from '../leo';
import { NEW_JOB } from '../work/newJob';
import { streamEvents } from './eventStream';
import { type InboxOptions, inboxRoutes } from './inboxRoutes';
import { createJobBoard } from './jobBoard';
import { detailOf } from './jobDetail';

const templatesWith = ({ resolveStep }: Pick<StepLibrary, 'resolveStep'>) =>
  templateNames().map((file): TemplateSummary => {
    const { name, title, steps } = readTemplate(file);
    return {
      name,
      title,
      steps: Object.entries(steps).map(([key, { use }]) => {
        const { definition } = resolveStep(use);
        return { key, name: definition.name, type: definition.type };
      }),
    };
  });

export type ApiOptions = InboxOptions & {
  readonly steps: StepLibrary;
  /** Returns the job's id. Throws a `Refusal` if it cannot start. */
  readonly startJob: (job: NewJob) => string;
  readonly stopJob: (id: string) => void;
  /** What a job changed up to a commit of its own. */
  readonly diffOf: (job: Job, commit: string) => Promise<JobDiff>;
};

const jobRoutes = ({ log, steps, startJob, stopJob, diffOf }: ApiOptions): Routes => {
  const board = createJobBoard(log);
  const eventsOf = (id = ''): readonly LoggedEvent[] => {
    const events = log.eventsOf(id);
    if (events.length === 0) throw new Refusal(404, 'There is no such job.');
    return events;
  };
  return {
    '/api/health': ({ response }) => {
      sendJson(response, 200, { ok: true });
    },
    '/api/events': (exchange) => {
      streamEvents(exchange, board);
    },
    '/api/templates': ({ response }) => {
      sendJson(response, 200, templatesWith(steps));
    },
    '/api/jobs': ({ response, url }) => {
      const { searchParams: query } = url;
      if (query.get('finished') !== 'true') sendJson(response, 200, board.active());
      else sendJson(response, 200, board.finished(Number(query.get('before') ?? Infinity)));
    },
    'POST /api/jobs': async ({ request, response }) => {
      sendJson(response, 201, { id: startJob(await readJson(request, NEW_JOB)) });
    },
    '/api/jobs/:id': ({ response, params }) => {
      sendJson(response, 200, detailOf(eventsOf(params['id'])));
    },
    'POST /api/jobs/:id/stop': ({ response, params }) => {
      const { id } = jobState(eventsOf(params['id']));
      stopJob(id);
      response.writeHead(204).end();
    },
    '/api/jobs/:id/diff': async ({ response, params }) => {
      const job = jobState(eventsOf(params['id']));
      const none: JobDiff = { files: [], isCut: false };
      sendJson(response, 200, job.commit === null ? none : await diffOf(job, job.commit));
    },
  };
};

/** What the web can ask. The answers' types are in core's `api.ts`. */
export const apiRoutes = (options: ApiOptions): Routes => ({
  ...jobRoutes(options),
  ...inboxRoutes(options),
});
