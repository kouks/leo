import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

import { type Container, type Program, runArgs } from './container';
import { docker } from './docker';

/** What the Docker client ends with when it could not start the container. A program may do so too. */
const DOCKER_FAILED = 125;
const DOCKERS_WORDS = /^docker: /m;

const MAX_COMPLAINT = 2000;
const RETRY_MS = 50;

/**
 * Starts a program in a container of its own. What it reads and writes goes through the process
 * that this returns, which is the Docker client. Killing that one alone would leave the container
 * running, so its `kill` removes the container. It emits an error, in Docker's own words, when
 * there was no container to run the program in.
 */
export const startContainer = (
  container: Container,
  program: Program,
): ChildProcessWithoutNullStreams => {
  const name = `leo-${randomUUID()}`;
  const client = spawn('docker', runArgs(name, container, program), {
    env: { ...process.env, ...program.env },
    // Ctrl+C is for Leo, which ends its containers itself.
    detached: true,
  });
  let isKilled = false;
  let complaint = '';
  client.stderr.setEncoding('utf8').on('data', (chunk: string) => {
    complaint = (complaint + chunk).slice(-MAX_COMPLAINT);
  });
  client.on('exit', (code) => {
    const hasFailed = code === DOCKER_FAILED && DOCKERS_WORDS.test(complaint);
    if (hasFailed && !isKilled) client.emit('error', new Error(complaint.trim()));
  });
  // Nobody may listen any more, and then an error would end Leo.
  client.on('error', () => undefined);
  // Prints the name of what it removed.
  const remove = () => docker('rm', '--force', name).catch(() => '');
  const removeForGood = async () => {
    // The client may still be about to make the container. Killed now, it would leave one behind.
    while ((await remove()) === '' && client.exitCode === null) await sleep(RETRY_MS);
  };
  return Object.assign(client, {
    kill: () => {
      isKilled = true;
      void removeForGood();
      return true;
    },
  });
};
