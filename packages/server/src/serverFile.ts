import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Holds the link of the Leo that is running, for `leo start`. Only its owner can read it. */
const fileIn = (home: string): string => path.join(home, 'link');

export const saveLink = (home: string, link: string): void => {
  // Removed first: the mode is only for a new file.
  rmSync(fileIn(home), { force: true });
  writeFileSync(fileIn(home), link, { mode: 0o600 });
};

export const forgetLink = (home: string): void => {
  rmSync(fileIn(home), { force: true });
};

/** Null when no Leo is running. One that was killed can leave its link behind. */
export const readLink = (home: string): string | null => {
  try {
    return readFileSync(fileIn(home), 'utf8');
  } catch {
    return null;
  }
};
