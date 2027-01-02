import type { Engine } from '@leo/core/engine';

import type { Routes } from '../http/httpServer';
import { sendJson } from '../http/reply';
import { readJson, Refusal } from '../http/request';
import type { Registry } from '../integrations/registry';
import { readTemplate } from '../leo';
import { findInput, searchInputs, takeInputs } from '../work/jobInputs';
import { localInputs, NEW_JOB, NEW_LOCAL_JOB } from '../work/newJob';

export type StartOptions = {
  readonly integrations: Registry;
  /** Throws a `Refusal` if no job can start. */
  readonly startJob: Engine['startJob'];
};

const wordOf = ({ searchParams }: URL, name: string): string => {
  const word = searchParams.get(name);
  if (word === null) throw new Refusal(400, `Expected \`${name}\``);
  return word;
};

/** Starts jobs, and finds what they can be given. */
export const startRoutes = ({ integrations, startJob }: StartOptions): Routes => ({
  'POST /api/jobs': async ({ request, response }) => {
    const job = await readJson(request, NEW_JOB);
    const template = readTemplate(job.template);
    const inputs = await takeInputs(integrations, template, job.inputs);
    sendJson(response, 201, { id: startJob(template, inputs) });
  },
  'POST /api/jobs/local': async ({ request, response }) => {
    const job = await readJson(request, NEW_LOCAL_JOB);
    sendJson(response, 201, { id: startJob(readTemplate(job.template), localInputs(job)) });
  },
  '/api/inputs/resolve': async ({ response, url }) => {
    const found = await findInput(integrations, wordOf(url, 'type'), wordOf(url, 'ref'));
    sendJson(response, 200, found);
  },
  '/api/inputs/search': async ({ response, url }) => {
    const found = await searchInputs(integrations, wordOf(url, 'type'), wordOf(url, 'q'));
    sendJson(response, 200, found);
  },
});
