import { setTimeout as sleep } from 'node:timers/promises';

import { docker } from './docker';
import { imageVersion, VERSION_LABEL } from './image';

const NO_DOCKER =
  'Leo runs agents in Docker, and cannot reach it. Start Docker, or pass --no-docker to run them on this computer with your own rights.';
const OLD_IMAGE =
  'The image that agents run in is missing or out of date. Run `pnpm docker:build`.';

/** An error whose message is for the owner. */
export const dockerProblem = (message: string, cause?: unknown) =>
  Object.assign(new Error(message, { cause }), { code: 'ERR_DOCKER' });

/** Throws if no agent could start. The message is for the owner, under the code `ERR_DOCKER`. */
export const checkDocker = async (image: string): Promise<void> => {
  try {
    await docker('version');
  } catch (error) {
    throw dockerProblem(NO_DOCKER, error);
  }
  const format = `{{index .Config.Labels "${VERSION_LABEL}"}}`;
  const version = await docker('image', 'inspect', '--format', format, image).catch(() => null);
  if (version !== imageVersion()) throw dockerProblem(OLD_IMAGE);
};

/** The label with the data folder of the Leo that a container belongs to. */
export const HOME_LABEL = 'leo.home';
/** The label with the id of the job that it works for. */
export const JOB_LABEL = 'leo.job';

const WAIT_MS = 250;
const MAX_TRIES = 40;

/** Removes what the last Leo on this data folder left running. Another Leo's are not touched. */
export const removeLeftContainers = async (home: string): Promise<void> => {
  const ofHome = ['--filter', `label=${HOME_LABEL}=${home}`];
  for (let tries = 1; ; tries += 1) {
    const ids = await docker('ps', '--all', '--quiet', ...ofHome);
    if (ids === '') return;
    // The last Leo may be at it still, and then Docker refuses to do it twice.
    await docker('rm', '--force', ...ids.split('\n')).catch((error: unknown) => {
      if (tries === MAX_TRIES) throw error;
    });
    await sleep(WAIT_MS);
  }
};
