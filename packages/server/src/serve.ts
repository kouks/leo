import { once } from 'node:events';

import { createEngine } from '@leo/core/engine';

import { apiRoutes } from './api/apiRoutes';
import { openFakeLeo } from './fake/fakeLeo';
import { type HttpServer, startHttpServer } from './http/httpServer';
import { Refusal } from './http/request';
import { leoHome, readTemplate, WEB_DIR } from './leo';
import type { Output } from './output';
import { type LeoOptions, openOwnLeo } from './ownLeo';
import type { ServeArgs } from './serveArgs';
import { forgetLink, saveLink } from './serverFile';
import { hasToken, NO_TOKEN } from './work/claudeToken';
import { inputsFor } from './work/newJob';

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
    const stopTidying = leo.tidy(engine);
    return {
      ...server,
      close: async () => {
        if (!isFake) forgetLink(home);
        await engine.close();
        await stopTidying();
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
