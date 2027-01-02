import { setTimeout as sleep } from 'node:timers/promises';

import { docker } from './docker';
import { HOME_LABEL, JOB_LABEL } from './labels';

const WAIT_MS = 250;
const MAX_TRIES = 40;

/** Removes the containers of the Leo on this data folder, or of one of its jobs. No other Leo's. */
export const removeLeftContainers = async (home: string, jobId?: string): Promise<void> => {
  const ofHome = ['--filter', `label=${HOME_LABEL}=${home}`];
  if (jobId !== undefined) ofHome.push('--filter', `label=${JOB_LABEL}=${jobId}`);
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
