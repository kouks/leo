import { parseArgs } from 'node:util';

export const SERVE_USAGE = 'leo serve [--port <number>]';

/** The web's dev server (`packages/web/vite.config.ts`) looks for Leo here. */
const PORT = '5360';

export type ServeArgs = {
  /** 0 takes any free one. */
  readonly port: number;
};

/** Reads `--port <number>`. Throws with what to type instead. */
export const readServeArgs = (args: readonly string[]): ServeArgs => {
  const { values } = parseArgs({
    args: [...args],
    options: { port: { type: 'string', default: PORT } },
  });
  const port = /^\d{1,5}$/.test(values.port) ? Number(values.port) : NaN;
  if (!(port <= 65_535)) throw new Error(`"${values.port}" is not a port. Usage: ${SERVE_USAGE}`);
  return { port };
};
