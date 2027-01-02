import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';

const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = constants;
export const MAX_BYTES = 100_000;

/**
 * Reads a file that an agent wrote, up to a size. Null when there is none, or something else in its
 * place: a link could lead to any file of the owner's, and a pipe would never end.
 */
export const readAgentFile = (file: string): string | null => {
  let opened: number;
  try {
    opened = openSync(file, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  } catch {
    return null;
  }
  try {
    if (!fstatSync(opened).isFile()) return null;
    const bytes = Buffer.alloc(MAX_BYTES);
    return bytes.toString('utf8', 0, readSync(opened, bytes));
  } finally {
    closeSync(opened);
  }
};
