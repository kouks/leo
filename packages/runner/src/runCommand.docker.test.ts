import { randomUUID } from 'node:crypto';

import { afterAll, describe, expect, it } from 'vitest';

import { docker } from './docker/docker';
import { AGENT_IMAGE } from './docker/image';
import { HOME_LABEL } from './docker/labels';
import { removeLeftContainers } from './docker/leftContainers';
import { runCommand } from './runCommand';

const HOME = `/nowhere/${randomUUID()}`;
const CONTAINER = {
  image: AGENT_IMAGE,
  labels: { [HOME_LABEL]: HOME },
  network: 'none',
  volumes: {},
};
const running = () => docker('ps', '--all', '--quiet', '--filter', `label=${HOME_LABEL}=${HOME}`);

const run = (command: string, signal = new AbortController().signal) =>
  runCommand(
    { name: 'Check', run: command },
    { cwd: '/work', env: { CI: '1' }, signal, container: CONTAINER },
  );

afterAll(() => removeLeftContainers(HOME));

describe('a command in a container', () => {
  it('reports its exit code and its output as on the host', async () => {
    expect(await run('echo "$CI"; pwd; echo no >&2; exit 3')).toMatchObject({
      name: 'Check',
      exitCode: 3,
      output: expect.stringMatching(/1\n\/work/) as string,
    });
    expect(await run('kill -9 $$')).toMatchObject({ exitCode: 137 });
    // What Docker itself ends with when it fails.
    expect(await run('exit 125')).toMatchObject({ exitCode: 125 });
    expect(await run('cat; echo over')).toMatchObject({ exitCode: 0, output: 'over' });
  });

  it('has no token, and ends with everything that it started', async () => {
    const { output } = await run('env; sleep 300 & echo left');
    expect(output).toMatch(/left$/);
    expect(output).not.toMatch(/token/i);
    await expect.poll(running).toBe('');
  });

  it('is removed when it is aborted', async () => {
    const job = new AbortController();
    const end = run('sleep 300', job.signal);
    await expect.poll(running, { timeout: 5000 }).not.toBe('');
    job.abort();
    await expect(end).rejects.toThrow('aborted');
    await expect.poll(running).toBe('');
  });

  it('is not a failed check when Docker could not run it', async () => {
    const container = { ...CONTAINER, image: 'leo-nope' };
    const { signal } = new AbortController();
    const check = { name: 'Check', run: 'true' };
    const end = runCommand(check, { cwd: '/work', env: {}, signal, container });
    await expect(end).rejects.toThrow('No such image: leo-nope');
  });
});
