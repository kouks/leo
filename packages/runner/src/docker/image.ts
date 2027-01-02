import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const AGENT_IMAGE = 'leo-agent';
export const PROXY_IMAGE = 'leo-proxy';

const DOCKER = path.join(import.meta.dirname, '../../../../docker');

/** What each image is made from. */
export const IMAGE_FOLDERS = {
  [AGENT_IMAGE]: path.join(DOCKER, 'agent'),
  [PROXY_IMAGE]: path.join(DOCKER, 'proxy'),
} as const;

/** The label that says which version of that an image was made from. */
export const VERSION_LABEL = 'leo.version';

/** Changes with anything in the folder, so that an image from before the change is known as old. */
export const imageVersion = (folder: string): string => {
  const hash = createHash('sha256');
  for (const file of readdirSync(folder).sort()) {
    hash.update(`${file}\0`).update(readFileSync(path.join(folder, file)));
  }
  return hash.digest('hex').slice(0, 12);
};
