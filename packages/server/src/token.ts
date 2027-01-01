import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

import { leoHome } from './leo';
import type { Output } from './output';
import { saveToken } from './work/claudeToken';

/** Reads one line. What is typed in a terminal does not show. */
const readSecret = async (): Promise<string> => {
  const { stdin } = process;
  const nowhere = new Writable({
    write: (_chunk, _encoding, done) => {
      done();
    },
  });
  const lines = createInterface({ input: stdin, output: nowhere, terminal: stdin.isTTY });
  for await (const line of lines) return line;
  return '';
};

/** Saves the Claude token that Leo's agents use. Returns the process's exit code. */
export const token = async ({ print, complain }: Output): Promise<number> => {
  if (process.stdin.isTTY) print('Paste the token from `claude setup-token`. It will not show.');
  try {
    saveToken(leoHome(), await readSecret());
  } catch (error) {
    complain((error as Error).message);
    return 1;
  }
  print('Saved.');
  return 0;
};
