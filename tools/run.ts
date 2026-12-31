/**
 * `node tools/run.ts <script> [args]`: runs a script that imports workspace packages. Vite resolves
 * `@/…` and imports without an extension, as it does in the app and in the tests.
 */
import path from 'node:path';

import { runnerImport } from 'vite';

// The script then finds its own path and arguments where Node would have put them.
process.argv.splice(1, 1);
const [, script] = process.argv;
if (script === undefined) throw new Error('Pass the script to run.');

await runnerImport(path.resolve(script), {
  configFile: false,
  logLevel: 'error',
  resolve: { tsconfigPaths: true },
});
