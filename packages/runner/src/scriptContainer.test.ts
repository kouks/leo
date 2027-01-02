import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { expect, it, vi } from 'vitest';

import { runCommand } from './runCommand';

it('runs in its container with nothing but CI around', async () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'leo-docker-'));
  // A stand-in for the Docker client, which prints what it is told.
  writeFileSync(path.join(folder, 'docker'), '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 });
  vi.stubEnv('PATH', `${folder}:${process.env['PATH']}`);
  try {
    const { output } = await runCommand(
      { name: 'Tests', run: 'npm test && echo "$CI"' },
      {
        cwd: '/work',
        env: { CI: '1' },
        signal: new AbortController().signal,
        container: { image: 'leo-agent', labels: {}, network: 'none', volumes: { work: '/work' } },
      },
    );
    const args = output.split('\n');
    const after = (flag: string) => args.filter((_arg, index) => args[index - 1] === flag);
    expect(args[0]).toBe('run');
    expect(after('--env')).toEqual(['CI']);
    expect(after('--mount')).toEqual(['type=volume,source=work,target=/work']);
    expect(args.slice(-4)).toEqual(['leo-agent', 'sh', '-c', 'npm test && echo "$CI"']);
  } finally {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true });
  }
});
