import { cli } from './cli';

/** `pnpm leo`. */
process.exitCode = await cli(process.argv.slice(2), {
  print: console.log,
  complain: console.error,
});
