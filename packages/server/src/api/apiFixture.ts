import type { JobDiff } from '@leo/core/api';
import { createEngine } from '@leo/core/engine';
import type { Executors, StepEvent } from '@leo/core/executor';
import { type FakeScript, fakeExecutors } from '@leo/core/fakeExecutors';
import type { Job } from '@leo/core/job';

import { FAKE_INTEGRATIONS } from '../fake/fakeIntegrations';
import type { CommitRange } from '../git/jobClones';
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
  /** What the commands of each round leave. */
  readonly found?: readonly { readonly commit: string }[];
};

/** Executors that end as scripted, with more to tell than the plain fake ones. */
const actors = (outcomes: FakeScript, { said = [], found = [] }: RunOptions): Executors => {
  const fake = fakeExecutors(outcomes);
  return {
    ...fake,
    agent: {
      async *run(context) {
        yield* said;
        yield* fake.agent.run(context);
      },
    },
    script: {
      async *run(context) {
        for await (const event of fake.script.run(context)) {
          yield event.type === 'ended' ? { ...event, ...found[context.round - 1] } : event;
        }
      },
    },
  };
};

/** Signs in, and asks as the web does. */
const signIn = async (link: string) => {
  const { origin } = new URL(link);
  const { headers: signedIn } = await fetch(link, { redirect: 'manual' });
  const cookie = signedIn.get('set-cookie')?.split(';')[0] ?? '';
  const ask = (target: string, headers: Record<string, string> = {}) =>
    fetch(origin + target, { headers: { cookie, ...headers } });
  const send = (method: string, target: string, body: unknown) =>
    fetch(origin + target, {
      method,
      headers: { cookie, origin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  return {
    cookie,
    ask,
    send,
    get: async <T>(target: string) => (await (await ask(target)).json()) as T,
    post: (target: string, body: unknown) => send('POST', target, body),
  };
};

/** A diff with one file, which is named after the job and the commits that were asked for. */
const diffOf = (job: Job, { from, to }: CommitRange): Promise<JobDiff> => {
  const path = `${job.id}: ${from} to ${to}`;
  const file = { path, status: 'modified', added: null, removed: null, hunks: null } as const;
  return Promise.resolve({ files: [file], isCut: false });
};

/** Every repository has this one branch, and nobody answers for `down`. */
const hasBranch = (_: string, branch: string): Promise<boolean> =>
  branch === 'down' ? Promise.reject(new Error('git: down')) : Promise.resolve(branch === 'next');

const complain = (line: string) => {
  throw new Error(line);
};

/** An empty Leo that answers over HTTP, with a client that is signed in. */
export const startApi = async () => {
  const leo = openLeo(':memory:', { integrations: FAKE_INTEGRATIONS });
  const engine = createEngine({ ...leo, executors: fakeExecutors() });
  const routes = apiRoutes({ ...leo, ...engine, diffOf, hasBranch });
  const server = await startHttpServer({ port: 0, webDir: '', routes, complain });
  /** Runs a job until it is over or needs the owner. Returns its id. */
  const run = async (outcomes: FakeScript, { inputs = INPUTS, ...told }: RunOptions = {}) => {
    const executors = actors(outcomes, told);
    const engine = createEngine({ ...leo, executors });
    const id = engine.startJob(readTemplate('implement-feature'), inputs);
    await engine.idle();
    return id;
  };

  return {
    ...(await signIn(server.link)),
    log: leo.log,
    link: server.link,
    run,
    close: async () => {
      await server.close();
      leo.db.close();
    },
  };
};
