/** `pnpm docker:build`: makes the image that agents run in. */
import { execFileSync } from 'node:child_process';

import { AGENT_IMAGE, IMAGE_FOLDER, imageVersion, VERSION_LABEL } from './image';

const label = `${VERSION_LABEL}=${imageVersion()}`;
execFileSync('docker', ['build', '--tag', AGENT_IMAGE, '--label', label, IMAGE_FOLDER], {
  stdio: 'inherit',
});
