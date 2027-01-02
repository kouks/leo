/** `pnpm docker:build`: makes the images that Leo runs its containers from. */
import { execFileSync } from 'node:child_process';

import { IMAGE_FOLDERS, imageVersion, VERSION_LABEL } from './image';

for (const [image, folder] of Object.entries(IMAGE_FOLDERS)) {
  const label = `${VERSION_LABEL}=${imageVersion(folder)}`;
  execFileSync('docker', ['build', '--tag', image, '--label', label, folder], { stdio: 'inherit' });
}
