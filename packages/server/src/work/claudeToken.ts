import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { invariant } from '@leo/core/assert';

export const NO_TOKEN =
  'Leo has no Claude token. Run `claude setup-token`, then `pnpm leo token`, and paste it there.';

const fileIn = (home: string): string => path.join(home, 'claude-token');

export const hasToken = (home: string): boolean => existsSync(fileIn(home));

export const readToken = (home: string): string => {
  invariant(hasToken(home), NO_TOKEN);
  return readFileSync(fileIn(home), 'utf8').trim();
};

/** Keeps the token where only its owner can read it. */
export const saveToken = (home: string, text: string): void => {
  const token = text.trim();
  // An API key starts differently. Leo never uses one: it bills separately.
  invariant(
    /^sk-ant-oat[\w-]+$/.test(token),
    'That is not what `claude setup-token` prints. Its token starts with sk-ant-oat.',
  );
  mkdirSync(home, { recursive: true, mode: 0o700 });
  writeFileSync(fileIn(home), `${token}\n`, { mode: 0o600 });
  // The mode above is only for a new file.
  chmodSync(fileIn(home), 0o600);
};
