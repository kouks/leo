import type { NewJob } from '@leo/core/api';
import { createEngine } from '@leo/core/engine';
import type { StepContext, StepEvent } from '@leo/core/executor';
import { type FakeScript, fakeExecutors } from '@leo/core/fakeExecutors';
import type { Job } from '@leo/core/job';

import { startHttpServer } from '../http/httpServer';
import { openLeo, readTemplate } from '../leo';
import { apiRoutes } from './apiRoutes';

/** What the API's tests share. */

export const INPUTS: Job['inputs'] = {
  repo: [{ ref: 'acme/web', title: 'acme/web' }],
  ticket: [{ ref: 'LIN-482', title: 'CSV export', url: 'https://linear.app/acme/issue/LIN-482' }],
};

type RunOptions = {
  readonly inputs?: Job['inputs'];
  /** What each agent says before it ends. */
  readonly said?: readonly StepEvent[];
};

/** Signs in, and asks as the web does. */
const signIn = async (link: string) => {
  const { origin } = new URL(link);
  const { headers: signedIn } = await fetch(link, { redirect: 'manual' });
  const cookie = signedIn.get('set-cookie')?.split(';')[0] ?? '';
  const ask = (target: string, headers: Record<string, string> = {}) =>
    fetch(origin + target, { headers: { cookie, ...headers } });
  return {
    cookie,
    ask,
    get: async <T>(target: string) => (await (await ask(target)).json()) as T,
    post: (target: string, body: unknown) =>
      fetch(origin + target, {
        method: 'POST',
        headers: { cookie, origin, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
  };
};

/** An empty Leo that answers over HTTP, with a client that is signed in. */
export const startApi = async () => {
  const leo = openLeo(':memory:');
  const complain = (line: string) => {
    throw new Error(line);
  };
  const jobs: NewJob[] = [];
  const startJob = (job: NewJob): string => {
    jobs.push(job);
    return '1';
  };
  const routes = apiRoutes({ ...leo, startJob });
  const server = await startHttpServer({ port: 0, webDir: '', routes, complain });
  /** Runs a job until it is over or needs the owner. Returns its id. */
  const run = async (script: FakeScript, { inputs = INPUTS, said = [] }: RunOptions = {}) => {
    const fake = fakeExecutors(script);
    const agent = {
      async *run(context: StepContext) {
        yield* said;
        yield* fake.agent.run(context);
      },
    };
    const engine = createEngine({ ...leo, executors: { ...fake, agent } });
    const id = engine.startJob(readTemplate('implement-feature'), inputs);
    await engine.idle();
    return id;
  };

  return {
    ...(await signIn(server.link)),
    log: leo.log,
    link: server.link,
    /** The jobs it was asked to start. */
    jobs,
    run,
    close: async () => {
      await server.close();
      leo.db.close();
    },
  };
};
