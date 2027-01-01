import { templateNames } from './leo';
import type { Output } from './output';
import { run } from './run';
import { readRunArgs, RUN_USAGE } from './runArgs';
import { serve } from './serve';
import { readServeArgs, SERVE_USAGE } from './serveArgs';
import { start } from './start';
import { readStartArgs, START_USAGE } from './startArgs';
import { token } from './token';

const USAGE = `Usage: ${[SERVE_USAGE, START_USAGE, 'leo token', RUN_USAGE].join('\n       ')}`;

type Command = () => Promise<number>;

/** Each command, ready to run once it has its arguments. They throw with what to type instead. */
const COMMANDS: Readonly<Record<string, (args: readonly string[], output: Output) => Command>> = {
  run: (args, output) => {
    const runArgs = readRunArgs(args, templateNames());
    return () => run(runArgs, output);
  },
  serve: (args, output) => {
    const serveArgs = readServeArgs(args);
    return () => serve(serveArgs, output);
  },
  start: (args, output) => {
    // pnpm runs scripts in the repository, and keeps where the owner was in INIT_CWD.
    const startArgs = readStartArgs(args, process.env['INIT_CWD'] ?? process.cwd());
    return () => start(startArgs, output);
  },
  token: (_args, output) => () => token(output),
};

const readCommand = ([name = '', ...args]: readonly string[], output: Output): Command => {
  const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (command === undefined) throw new Error(USAGE);
  return command(args, output);
};

/** Runs one command and returns the process's exit code. */
export const cli = async (args: readonly string[], output: Output): Promise<number> => {
  let command: Command;
  try {
    command = readCommand(args, output);
  } catch (error) {
    output.complain((error as Error).message);
    return 1;
  }
  return command();
};
