import type { JobDiff, NewJob } from '@leo/core/api';
import { createEngine } from '@leo/core/engine';
import type { CheckResult, Executors, StepEvent } from '@leo/core/executor';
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
  /** What the commands of each round leave. */
  readonly found?: readonly {
    readonly checks: readonly CheckResult[];
    readonly commit: string;
  }[];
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

/** Says the diff is cut for one commit of one job alone. */
const diffOf = (job: Job, commit: string): Promise<JobDiff> =>
  Promise.resolve({ files: [], isCut: `${job.id} ${commit}` === '1 abc2' });

const complain = (line: string) => {
  throw new Error(line);
};

/** An empty Leo that answers over HTTP, with a client that is signed in. */
export const startApi = async () => {
  const leo = openLeo(':memory:');
  const jobs: NewJob[] = [];
  const startJob = (job: NewJob): string => {
    jobs.push(job);
    return '1';
  };
  const stopped: string[] = [];
  const stopJob = (id: string) => {
    stopped.push(id);
  };
  const { resolve, message } = createEngine({ ...leo, executors: fakeExecutors() });
  const routes = apiRoutes({ ...leo, startJob, stopJob, resolve, message, diffOf });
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
    /** The jobs it was asked to start. */
    jobs,
    /** The jobs it was asked to stop. */
    stopped,
    run,
    close: async () => {
      await server.close();
      leo.db.close();
    },
  };
};
