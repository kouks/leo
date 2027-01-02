/** What a job's processes run in, and all that they can reach. */
export type Container = {
  readonly image: string;
  /**
   * Where it has each Docker volume. It never has a folder of this computer: an agent could leave
   * links there that lead Leo's own programs to other files of its owner.
   */
  readonly volumes: Readonly<Record<string, string>>;
  /** What Docker calls the network that it is on. */
  readonly network: string;
  /** What is in its environment whatever it runs. Not for secrets: it is in the arguments. */
  readonly env?: Readonly<Record<string, string>>;
  /** Whose it is, so that Leo finds it again. */
  readonly labels: Readonly<Record<string, string>>;
};

export type Program = {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd?: string;
  readonly env: Readonly<Record<string, string | undefined>>;
};

const LIMITS = ['--memory', '4g', '--pids-limit', '600'];
export const NO_RIGHTS = ['--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'];

const pairs = (flag: string, values: readonly string[]) => values.flatMap((value) => [flag, value]);
const assigned = (values: Readonly<Record<string, string>>) =>
  Object.entries(values).map(([name, value]) => `${name}=${value}`);

/**
 * What to tell the Docker client to start a program in a container of its own, which is gone once
 * the program ends. The client gets the program's environment, and passes it on by name: whatever
 * is in the arguments is there for every user of this computer to see.
 */
export const runArgs = (
  name: string,
  { image, volumes, network, labels, env: own = {} }: Container,
  { command, args, cwd = '/', env }: Program,
): readonly string[] => [
  ...['run', '--interactive', '--rm', '--init', '--name', name],
  // Anyone may have published an image of that name.
  ...['--pull', 'never'],
  ...NO_RIGHTS,
  ...LIMITS,
  ...['--network', network],
  ...pairs('--label', assigned(labels)),
  ...pairs(
    '--mount',
    Object.entries(volumes).map(([name, to]) => `type=volume,source=${name},target=${to}`),
  ),
  ...['--workdir', cwd],
  ...pairs('--env', assigned(own)),
  ...pairs(
    '--env',
    Object.keys(env).filter((key) => env[key] !== undefined),
  ),
  ...[image, command, ...args],
];
