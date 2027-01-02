import { parseArgs } from 'node:util';

export const SERVE_USAGE =
  'leo serve [--port <number>] [--fake] [--no-docker] [--keep-failed <hours>]';

/** The web's dev server (`packages/web/vite.config.ts`) looks for Leo here. */
const PORT = '5360';

export type ServeArgs = {
  /** 0 takes any free one. */
  readonly port: number;
  /** Made-up jobs that are kept nowhere, instead of the owner's. */
  readonly isFake: boolean;
  /** Whether agents run in containers, and not on this computer with the owner's rights. */
  readonly hasDocker: boolean;
  /** How long a failed job keeps its volumes, for its owner to look inside. */
  readonly keepFailedHours: number;
};

/** Reads the flags. Throws with what to type instead. */
export const readServeArgs = (args: readonly string[]): ServeArgs => {
  const { values } = parseArgs({
    args: [...args],
    options: {
      port: { type: 'string', default: PORT },
      fake: { type: 'boolean', default: false },
      'no-docker': { type: 'boolean', default: false },
      'keep-failed': { type: 'string', default: '24' },
    },
  });
  const port = /^\d{1,5}$/.test(values.port) ? Number(values.port) : NaN;
  if (!(port <= 65_535)) throw new Error(`"${values.port}" is not a port. Usage: ${SERVE_USAGE}`);
  const hours = values['keep-failed'];
  if (!/^\d{1,4}$/.test(hours)) {
    throw new Error(`"${hours}" is not a number of hours. Usage: ${SERVE_USAGE}`);
  }
  return {
    port,
    isFake: values.fake,
    hasDocker: !values['no-docker'],
    keepFailedHours: Number(hours),
  };
};
