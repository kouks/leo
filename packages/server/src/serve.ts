import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { createEngine } from '@leo/core/engine';
import type { Job } from '@leo/core/job';

import { apiRoutes } from './api/apiRoutes';
import { openFakeLeo } from './fake/fakeLeo';
import { type CommitRange, createJobClones } from './git/jobClones';
import { type HttpServer, startHttpServer } from './http/httpServer';
import { Refusal } from './http/request';
import { leoHome, openLeo, readTemplate, WEB_DIR } from './leo';
import type { Output } from './output';
import type { ServeArgs } from './serveArgs';
import { forgetLink, saveLink } from './serverFile';
import { hasToken, NO_TOKEN } from './work/claudeToken';
import { jobPlace } from './work/jobPlace';
import { inputsFor, sourceOf } from './work/newJob';
import { realExecutors } from './work/realExecutors';

export type LeoOptions = ServeArgs & {
  /** The folder with everything Leo keeps. It is made if there is none. */
  readonly home: string;
  readonly complain: Output['complain'];
};

/** The owner's jobs. */
const openOwnLeo = async ({ home, hasDocker }: LeoOptions) => {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const { files, makeReady, leave } = jobPlace(home, hasDocker);
  const clones = createJobClones(home, files);
  const executors = realExecutors({ clones, home, env: process.env });
  const leo = openLeo(path.join(home, 'leo.db'));
  // Keeps a second Leo out until this one is gone: both would run the same jobs.
  leo.db.exec('pragma locking_mode = exclusive; begin exclusive; commit');
  const leaveAll = async () => {
    try {
      await leave();
    } finally {
      // Last: the next Leo starts once it has the database.
      leo.db.close();
    }
  };
  try {
    await makeReady(leo.log);
  } catch (error) {
    leo.db.close();
    throw error;
  }
  const diffOf = (job: Job, range: CommitRange) => clones.diff(sourceOf(job), range);
  return { ...leo, executors, diffOf, leave: leaveAll };
};

/** Says why no job can start, or null. */
const obstacle = ({ isFake, home }: LeoOptions): string | null => {
  if (isFake) return 'This Leo has only made-up jobs. Start it without --fake.';
  return hasToken(home) ? null : NO_TOKEN;
};

/** Opens the database, starts the server and carries on with the unfinished jobs. */
export const startLeo = async (options: LeoOptions): Promise<HttpServer> => {
  const { home, port, isFake, complain } = options;
  const leo = await (isFake ? openFakeLeo() : openOwnLeo(options));
  const engine = createEngine(leo);
  const routes = apiRoutes({
    ...leo,
    ...engine,
    startJob: (job) => {
      const problem = obstacle(options);
      if (problem !== null) throw new Refusal(409, problem);
      return engine.startJob(readTemplate(job.template), inputsFor(job));
    },
  });
  try {
    const server = await startHttpServer({ port, complain, webDir: WEB_DIR, routes });
    if (!isFake) saveLink(home, server.link);
    engine.carryOn();
    return {
      ...server,
      close: async () => {
        if (!isFake) forgetLink(home);
        await engine.close();
        await server.close();
        await leo.leave();
      },
    };
  } catch (error) {
    await leo.leave();
    throw error;
  }
};

const SQLITE_BUSY = 5;

/** What the owner can do about it. Null for an error nobody expected. */
const explain = (error: unknown, { home, port }: LeoOptions): string | null => {
  if (!(error instanceof Error)) return null;
  const code = 'code' in error ? error.code : undefined;
  if (code === 'EADDRINUSE') return `Port ${port} is taken. Pass another one with --port.`;
  if (code === 'ERR_API_KEY' || code === 'ERR_DOCKER') return error.message;
  const isLocked = 'errcode' in error && error.errcode === SQLITE_BUSY;
  return isLocked ? `Another Leo is using ${home}.` : null;
};

/** Resolves once the owner stops the process. A second Ctrl+C does not wait for anything. */
const stopped = (): Promise<unknown> =>
  Promise.race(['SIGINT', 'SIGTERM'].map((signal) => once(process, signal)));

/** Runs until the process is stopped, and ends the steps that run. Returns its exit code. */
export const serve = async (args: ServeArgs, { print, complain }: Output): Promise<number> => {
  const options = { ...args, home: leoHome(), complain };
  let leo: HttpServer;
  let stop: Promise<unknown>;
  try {
    leo = await startLeo(options);
    // Before the link is out: whoever waits for it may press Ctrl+C at once.
    stop = stopped();
    print(`Open ${leo.link}`);
    if (!args.isFake && !hasToken(options.home)) print(NO_TOKEN);
  } catch (error) {
    const explanation = explain(error, options);
    if (explanation === null) throw error;
    complain(explanation);
    return 1;
  }
  await stop;
  await leo.close();
  return 0;
};
