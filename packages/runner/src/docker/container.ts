/** What a job's processes run in, and all of this computer that they can reach. */
export type Container = {
  readonly image: string;
  /** Where it has each folder of this computer. */
  readonly mounts: Readonly<Record<string, string>>;
  /** Whose it is, so that Leo finds it again. */
  readonly labels: Readonly<Record<string, string>>;
};

export type Program = {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd?: string;
  readonly env: Readonly<Record<string, string | undefined>>;
};

/** The user that the files of a job belong to, who has no rights here. */
const userHere = (): string => `${process.getuid?.() ?? 1000}:${process.getgid?.() ?? 1000}`;

const LIMITS = ['--memory', '4g', '--pids-limit', '600'];
const NO_RIGHTS = ['--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'];

const pairs = (flag: string, values: readonly string[]) => values.flatMap((value) => [flag, value]);

/**
 * What to tell the Docker client to start a program in a container of its own, which is gone once
 * the program ends. The client gets the program's environment, and passes it on by name: whatever
 * is in the arguments is there for every user of this computer to see.
 *
 * shortcut: its network reaches everything. LEO-31 closes it.
 */
export const runArgs = (
  name: string,
  { image, mounts, labels }: Container,
  { command, args, cwd = '/', env }: Program,
): readonly string[] => [
  ...['run', '--interactive', '--rm', '--init', '--name', name],
  // Anyone may have published an image of that name.
  ...['--pull', 'never'],
  ...['--user', userHere()],
  ...NO_RIGHTS,
  ...LIMITS,
  ...pairs(
    '--label',
    Object.entries(labels).map(([key, value]) => `${key}=${value}`),
  ),
  ...pairs(
    '--mount',
    Object.entries(mounts).map(([from, to]) => `type=bind,source=${from},target=${to}`),
  ),
  ...['--workdir', cwd],
  ...pairs(
    '--env',
    Object.keys(env).filter((key) => env[key] !== undefined),
  ),
  ...[image, command, ...args],
];
