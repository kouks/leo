import { setTimeout as sleep } from 'node:timers/promises';

import { docker } from './docker';
import { HOME_LABEL } from './labels';

const WAIT_MS = 250;
const MAX_TRIES = 40;

/** Removes every container of the Leo on this data folder. Another Leo's are not touched. */
export const removeLeftContainers = async (home: string): Promise<void> => {
  const ofHome = ['--filter', `label=${HOME_LABEL}=${home}`];
  for (let tries = 1; ; tries += 1) {
    const ids = await docker('ps', '--all', '--quiet', ...ofHome);
    if (ids === '') return;
    try {
      await docker('rm', '--force', ...ids.split('\n'));
    } catch (error) {
      // One may be on its way out already, and then Docker refuses to remove it twice.
      if (tries === MAX_TRIES) throw error;
      await sleep(WAIT_MS);
    }
  }
};
