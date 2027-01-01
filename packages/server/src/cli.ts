import { templateNames } from './leo';
import type { Output } from './output';
import { run } from './run';
import { readRunArgs, RUN_USAGE } from './runArgs';
import { serve } from './serve';
import { readServeArgs, SERVE_USAGE } from './serveArgs';

const USAGE = `Usage: ${RUN_USAGE}\n       ${SERVE_USAGE}`;

/** The command, ready to run. Throws with what to type instead. */
const readCommand = ([name, ...args]: readonly string[], output: Output) => {
  if (name === 'run') {
    const runArgs = readRunArgs(args, templateNames());
    return () => run(runArgs, output);
  }
  if (name === 'serve') {
    const serveArgs = readServeArgs(args);
    return () => serve(serveArgs, output);
  }
  throw new Error(USAGE);
};

/** Runs one command and returns the process's exit code. */
export const cli = async (args: readonly string[], output: Output): Promise<number> => {
  let command: () => Promise<number>;
  try {
    command = readCommand(args, output);
  } catch (error) {
    output.complain((error as Error).message);
    return 1;
  }
  return command();
};
