import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { expect, it } from 'vitest';

import { IMAGE_FOLDERS, imageVersion } from './image';

it('has another version once anything in its folder changes', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'leo-image-'));
  try {
    const versionWith = (file: string, content: string) => {
      writeFileSync(path.join(folder, file), content);
      return imageVersion(folder);
    };
    const first = versionWith('Dockerfile', 'FROM a');
    expect(versionWith('Dockerfile', 'FROM a')).toBe(first);
    expect(versionWith('Dockerfile', 'FROM b')).not.toBe(first);
    versionWith('Dockerfile', 'FROM a');
    expect(versionWith('allowlist', '')).not.toBe(first);
  } finally {
    rmSync(folder, { recursive: true });
  }
  const versions = Object.values(IMAGE_FOLDERS).map(imageVersion);
  expect(versions).toEqual([expect.stringMatching(/^[0-9a-f]{12}$/), expect.any(String)]);
});
