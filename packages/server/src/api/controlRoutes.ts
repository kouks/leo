import { type Control, controlProblems } from '@leo/core/controls';
import type { EventLog } from '@leo/core/eventLog';
import type { OwnerActions } from '@leo/core/ownerActions';
import { jobState } from '@leo/core/jobState';
import { z } from 'zod';

import type { Exchange, Routes } from '../http/httpServer';
import { readJson, Refusal } from '../http/request';
import { eventsOf } from './jobEvents';
import { WORDS } from './words';

export type ControlOptions = Pick<OwnerActions, Control> & { readonly log: EventLog };

const MESSAGE = z.strictObject({ text: WORDS.min(1) });

/** How the owner steers a job. */
export const controlRoutes = ({ log, message, ...actions }: ControlOptions): Routes => {
  /** The id of the request's job, if the owner can do this to it now. */
  const jobFor = (control: Control, { params }: Exchange): string => {
    const job = jobState(eventsOf(log, params['id']));
    const problem = controlProblems(job)[control];
    if (problem !== null) throw new Refusal(409, `${problem}.`);
    return job.id;
  };
  const route = (control: Exclude<Control, 'message'>) => (exchange: Exchange) => {
    actions[control](jobFor(control, exchange));
    exchange.response.writeHead(204).end();
  };
  return {
    'POST /api/jobs/:id/stop': route('stop'),
    'POST /api/jobs/:id/pause': route('pause'),
    'POST /api/jobs/:id/interrupt': route('interrupt'),
    'POST /api/jobs/:id/resume': route('resume'),
    'POST /api/jobs/:id/message': async (exchange) => {
      const { text } = await readJson(exchange.request, MESSAGE);
      message(jobFor('message', exchange), text);
      exchange.response.writeHead(204).end();
    },
  };
};
