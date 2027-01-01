import type { InboxEntry } from '@leo/core/api';
import { type Answer, answerProblem } from '@leo/core/ask';
import type { EventLog } from '@leo/core/eventLog';
import { openItems } from '@leo/core/inbox';
import { jobState } from '@leo/core/jobState';
import { z } from 'zod';

import type { Routes } from '../http/httpServer';
import { sendJson } from '../http/reply';
import { readJson, Refusal } from '../http/request';
import { jobNameOf, nameOf } from './jobSummary';

const WORDS = z.string().trim().max(10_000);

const ANSWER: z.ZodType<Answer> = z.union([
  z.strictObject({ choice: z.string(), note: WORDS.exactOptional() }),
  z.strictObject({ text: WORDS }),
]);

export type InboxOptions = {
  readonly log: EventLog;
  /** Answers an open item. */
  readonly resolve: (itemId: string, answer: Answer) => void;
};

/** What waits for the owner, and the one way to answer it, whatever it is. */
export const inboxRoutes = ({ log, resolve }: InboxOptions): Routes => ({
  '/api/inbox': ({ response }) => {
    const entries = openItems(log).map((item): InboxEntry => {
      const job = jobState(log.eventsOf(item.jobId));
      return { ...item, jobName: jobNameOf(job), stepName: nameOf(job, item.step) };
    });
    sendJson(response, 200, entries);
  },
  'POST /api/inbox/:id/resolve': async ({ request, response, params }) => {
    const answer = await readJson(request, ANSWER);
    const item = openItems(log).find(({ id }) => id === params['id']);
    if (item === undefined) throw new Refusal(409, 'That does not wait for an answer any more.');
    const problem = answerProblem(item.ask, answer);
    if (problem !== null) throw new Refusal(400, `${problem}.`);
    resolve(item.id, answer);
    response.writeHead(204).end();
  },
});
