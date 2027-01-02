import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { text } from 'node:stream/consumers';

import { afterAll, describe, expect, it } from 'vitest';

import { checkDocker } from './checkDocker';
import { docker } from './docker';
import { AGENT_IMAGE } from './image';
import { HOME_LABEL } from './labels';
import { removeLeftContainers } from './leftContainers';
import { startContainer } from './startContainer';

/** Marks the containers of this run, as a Leo on a data folder of its own would. */
const HOME = `/nowhere/${randomUUID()}`;
const CONTAINER = {
  image: AGENT_IMAGE,
  labels: { [HOME_LABEL]: HOME },
  network: 'none',
  volumes: {},
};
const shell = (script: string, env = {}) => ({ command: 'sh', args: ['-c', script], env });
const runningOf = (home: string) =>
  docker('ps', '--all', '--quiet', '--filter', `label=${HOME_LABEL}=${home}`);
const running = () => runningOf(HOME);

afterAll(() => removeLeftContainers(HOME));

describe('a container', () => {
  it('hears and speaks through its client, and is gone once its program ends', async () => {
    const env = { ONE: 'passed on', NONE: undefined };
    const client = startContainer(CONTAINER, shell('read a; echo "$a $ONE ${NONE-none}"', env));
    client.stdin.end('said\n');
    expect(await text(client.stdout)).toBe('said passed on none\n');
    if (client.exitCode === null) await once(client, 'exit');
    expect(client.exitCode).toBe(0);
    await expect.poll(running).toBe('');
  });

  it('is removed by a kill, with whatever it started', async () => {
    const client = startContainer(CONTAINER, shell('sleep 300 & echo up; sleep 300'));
    await once(client.stdout, 'data');
    expect(await running()).not.toBe('');
    const exit = once(client, 'exit');
    client.kill();
    await exit;
    await expect.poll(running).toBe('');
  });

  it('is removed by a kill that comes while it starts', async () => {
    const clients = Array.from({ length: 12 }, (_, index) => index * 30).map(async (wait) => {
      const client = startContainer(CONTAINER, shell('sleep 300'));
      const exit = once(client, 'exit');
      await new Promise((resolve) => setTimeout(resolve, wait));
      client.kill();
      await exit;
    });
    await Promise.all(clients);
    await expect.poll(running).toBe('');
  });

  it('says why Docker could not start it', async () => {
    const client = startContainer({ ...CONTAINER, image: 'leo-nope' }, shell('true'));
    const [error] = (await once(client, 'problem').catch((reason: unknown) => [reason])) as [Error];
    expect(error.message).toMatch(/No such image: leo-nope/);
  });
});

describe('Docker at the start of Leo', () => {
  it('has to have the image of this version', async () => {
    await checkDocker(AGENT_IMAGE);
    await expect(checkDocker('leo-nope')).rejects.toThrow(/Run `pnpm docker:build`/);
  });

  it("loses what the last Leo left, and keeps another one's", async () => {
    const other = `${HOME}-other`;
    const clients = [HOME, other].map((home) =>
      startContainer({ ...CONTAINER, labels: { [HOME_LABEL]: home } }, shell('echo up; sleep 300')),
    );
    await Promise.all(clients.map(({ stdout }) => once(stdout, 'data')));
    await removeLeftContainers(HOME);
    expect(await running()).toBe('');
    expect(await runningOf(other)).not.toBe('');
    await removeLeftContainers(other);
    expect(await runningOf(other)).toBe('');
  });
});
