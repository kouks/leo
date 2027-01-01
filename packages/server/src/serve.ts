import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

import { createEngine } from '@leo/core/engine';
import type { Executors } from '@leo/core/executor';

import { apiRoutes } from './api/apiRoutes';
import { openFakeLeo } from './fake/fakeLeo';
import { type HttpServer, startHttpServer } from './http/httpServer';
import { openLeo, WEB_DIR } from './leo';
import type { Output } from './output';
import type { ServeArgs } from './serveArgs';

const cannotRun = {
  run: () => {
    throw new Error('Leo cannot run real steps yet');
  },
};

/** shortcut: a job that has to run a step fails and says so. Replace it with M3's real executors. */
const EXECUTORS: Executors = {
  agent: cannotRun,
  script: cannotRun,
  gate: cannotRun,
  action: cannotRun,
  human: cannotRun,
};

export type LeoOptions = ServeArgs & {
  /** The folder with everything Leo keeps. It is made if there is none. */
  readonly home: string;
  readonly complain: Output['complain'];
};

/** The owner's jobs. */
const openOwnLeo = (home: string) => {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const leo = openLeo(path.join(home, 'leo.db'));
  // Keeps a second Leo out until this one is gone: both would run the same jobs.
  leo.db.exec('pragma locking_mode = exclusive; begin exclusive; commit');
  return { ...leo, executors: EXECUTORS };
};

/** Opens the database, starts the server and carries on with the unfinished jobs. */
export const startLeo = async (options: LeoOptions): Promise<HttpServer> => {
  const { home, port, isFake, complain } = options;
  const leo = isFake ? await openFakeLeo() : openOwnLeo(home);
  try {
    const server = await startHttpServer({
      port,
      complain,
      webDir: WEB_DIR,
      routes: apiRoutes(leo),
    });
    createEngine(leo).resume();
    return {
      ...server,
      close: async () => {
        await server.close();
        leo.db.close();
      },
    };
  } catch (error) {
    leo.db.close();
    throw error;
  }
};

const SQLITE_BUSY = 5;

/** What the owner can do about it. Null for an error nobody expected. */
const explain = (error: unknown, { home, port }: LeoOptions): string | null => {
  if (!(error instanceof Error)) return null;
  if ('code' in error && error.code === 'EADDRINUSE') {
    return `Port ${port} is taken. Pass another one with --port.`;
  }
  const isLocked = 'errcode' in error && error.errcode === SQLITE_BUSY;
  return isLocked ? `Another Leo is using ${home}.` : null;
};

/** Runs until the process is stopped. Returns its exit code if it could not start. */
export const serve = async (args: ServeArgs, { print, complain }: Output): Promise<number> => {
  const home = process.env['LEO_HOME'] ?? path.join(homedir(), '.leo');
  const options = { ...args, home, complain };
  try {
    const { link } = await startLeo(options);
    print(`Open ${link}`);
  } catch (error) {
    const explanation = explain(error, options);
    if (explanation === null) throw error;
    complain(explanation);
    return 1;
  }
  return new Promise<never>(() => undefined);
};
