import type { Engine } from '@leo/core/engine';
import type { Job } from '@leo/core/job';
import type { Queue } from '@leo/core/newJob';
import type { Template } from '@leo/core/template';

import type { JobClones } from '../git/jobClones';
import type { Routes } from '../http/httpServer';
import { sendJson } from '../http/reply';
import { readJson, Refusal } from '../http/request';
import type { Registry } from '../integrations/registry';
import { readTemplate } from '../leo';
import { findInput, PROBLEM, searchInputs, takeInputs } from '../work/jobInputs';
import { choicesIn, localInputs, NEW_JOB, NEW_LOCAL_JOB } from '../work/newJob';
import { repositoryOf } from './jobSummary';

export type StartOptions = Pick<Engine, 'ahead'> & {
  readonly integrations: Registry;
  readonly hasBranch: JobClones['hasBranch'];
  /** Throws a `Refusal` if no job can start. */
  readonly startJob: Engine['startJob'];
};

const wordOf = ({ searchParams }: URL, name: string): string => {
  const word = searchParams.get(name);
  if (word === null) throw new Refusal(400, `Expected \`${name}\``);
  return word;
};

type Started = Pick<Job, 'inputs' | 'options'> & { readonly template: Template };

/** Before the job starts, which could only fail. Throws a `Refusal` if the branch is not there. */
const checkBranch = async (
  { inputs, options: { baseBranch }, template }: Started,
  hasBranch: StartOptions['hasBranch'],
): Promise<void> => {
  const repository = repositoryOf({ template, inputs });
  if (baseBranch === undefined || repository === undefined) return;
  let isThere: boolean;
  try {
    isThere = await hasBranch(repository.ref, baseBranch);
  } catch (error) {
    throw new Refusal(409, (error as Error).message);
  }
  if (isThere) return;
  const baseBranchProblem = `${repository.title} has no branch "${baseBranch}"`;
  throw new Refusal(400, PROBLEM, { baseBranch: baseBranchProblem });
};

/** Starts jobs, and finds what they can be given. */
export const startRoutes = ({
  integrations,
  hasBranch,
  startJob,
  ahead,
}: StartOptions): Routes => ({
  'POST /api/jobs': async ({ request, response }) => {
    const job = await readJson(request, NEW_JOB);
    const choices = choicesIn(job, readTemplate(job.template));
    const inputs = await takeInputs(integrations, choices.template, job.inputs);
    await checkBranch({ ...choices, inputs }, hasBranch);
    sendJson(response, 201, { id: startJob(choices.template, inputs, choices.options) });
  },
  '/api/queue': ({ response }) => {
    const queue: Queue = { ahead: ahead() };
    sendJson(response, 200, queue);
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
