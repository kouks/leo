import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Runs a command of the Docker client to its end, and returns what it prints. */
export const docker = async (...args: readonly string[]): Promise<string> =>
  (await run('docker', args)).stdout.trim();
