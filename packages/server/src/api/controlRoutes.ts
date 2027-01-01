import { messageProblem } from '@leo/core/controls';
import type { EventLog } from '@leo/core/eventLog';
import { jobState } from '@leo/core/jobState';
import { z } from 'zod';

import type { Exchange, Routes } from '../http/httpServer';
import { readJson, Refusal } from '../http/request';
import { eventsOf } from './jobEvents';
import { WORDS } from './words';

export type ControlOptions = {
  readonly log: EventLog;
  readonly stopJob: (id: string) => void;
  /** Says something to the agent at work on a job. */
  readonly message: (id: string, text: string) => void;
};

const MESSAGE = z.strictObject({ text: WORDS.min(1) });

/** How the owner steers a job. */
export const controlRoutes = ({ log, stopJob, message }: ControlOptions): Routes => {
  const jobOf = ({ params }: Exchange) => jobState(eventsOf(log, params['id']));
  return {
    'POST /api/jobs/:id/stop': (exchange) => {
      stopJob(jobOf(exchange).id);
      exchange.response.writeHead(204).end();
    },
    'POST /api/jobs/:id/message': async (exchange) => {
      const { text } = await readJson(exchange.request, MESSAGE);
      const job = jobOf(exchange);
      const problem = messageProblem(job);
      if (problem !== null) throw new Refusal(409, `${problem}.`);
      message(job.id, text);
      exchange.response.writeHead(204).end();
    },
  };
};
