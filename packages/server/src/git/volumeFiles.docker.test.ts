import { rmSync } from 'node:fs';

import { must } from '@leo/core/assert';
import { docker, runInside } from '@leo/runner/docker/docker';
import { AGENT_IMAGE } from '@leo/runner/docker/image';
import { HOME_LABEL, JOB_LABEL } from '@leo/runner/docker/labels';
import { closeNetwork, openNetwork } from '@leo/runner/docker/network';
import type { Containers } from '@leo/runner/workspace';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { makeRepository } from './gitFixture';
import { createJobClones, type JobSource } from './jobClones';
import { volumeFiles } from './volumeFiles';

const acme = makeRepository();
const { dataDir } = acme;
const files = volumeFiles({ dataDir, image: AGENT_IMAGE });
const made = () => createJobClones(dataDir, volumeFiles({ dataDir, image: AGENT_IMAGE }));
const clones = made();
const volumes = async () =>
  (await docker('volume', 'ls', '--quiet', '--filter', `label=${HOME_LABEL}=${dataDir}`))
    .split('\n')
    .sort();

const sourceOf = (jobId: string): JobSource => ({
  jobId,
  name: 'CSV export',
  repository: acme.repository,
  inputs: { 'ticket.md': 'Export “it”\n' },
});

/** Runs a shell script in a container of the job, as its agent or as one of its checks. */
const inJob = async (jobId: string, script: string, as: 'agent' | 'script' = 'agent') => {
  const { containers } = await clones.open(sourceOf(jobId));
  const container = must(containers, 'Not in Docker')[as];
  return (await runInside(container, ['sh', '-c', `cd /work/clone; ${script}`])).trim();
};

beforeAll(async () => {
  await openNetwork(dataDir);
  await Promise.all(['1', '2'].map((id) => clones.open(sourceOf(id))));
});

afterAll(async () => {
  await closeNetwork(dataDir);
  await docker('volume', 'rm', ...(await volumes()));
  rmSync(acme.folder, { recursive: true });
});

describe("a job's volumes", () => {
  it('have its clone on a branch of its own, and what it was given', async () => {
    const workspace = await clones.open(sourceOf('1'));
    expect(workspace).toMatchObject({ dir: '/work/clone', base: acme.first, files: ['ticket.md'] });
    expect(await inJob('1', 'git status --short --branch; git rev-parse HEAD; ls')).toBe(
      `## leo/1-csv-export\n${acme.first}\nREADME.md`,
    );
    expect(await clones.readInput(sourceOf('1'), 'ticket.md')).toBe('Export “it”\n');
    expect(await clones.readInput(sourceOf('1'), 'SPEC.md')).toBeNull();
    expect(await inJob('1', 'stat --format=%u:%g /work /work/clone /work/inputs /claude')).toBe(
      Array(4).fill('1000:1000').join('\n'),
    );
  });

  it('are two for each job, and a container sees only those of its own', async () => {
    expect(await volumes()).toHaveLength(4);
    await inJob('1', 'touch /work/clone/mine /claude/mine');
    expect(await inJob('2', 'ls /work/clone /claude')).not.toContain('mine');
    expect(await inJob('1', 'ls /work/clone /claude')).toMatch(/mine[^]*mine/);
    // The checks get no sessions.
    expect(await inJob('1', 'ls /claude', 'script')).toBe('');
    expect(await inJob('1', 'ls', 'script')).toContain('mine');
  });

  it('hold no credentials, and no way back to the repository', async () => {
    expect(await inJob('1', 'git remote')).toBe('');
    const config = await inJob('1', 'git config --local --list');
    expect(config).not.toMatch(/token|password|credential|url/i);
    expect(config).toContain('user.email=leo@localhost');
  });

  it('are still there after a restart, and missed when they are gone', async () => {
    await inJob('2', 'echo half > draft.txt');
    expect((await made().open(sourceOf('2'))).files).toEqual(['ticket.md']);
    expect(await inJob('2', 'cat draft.txt')).toBe('half');
    const source = sourceOf('3');
    await clones.open(source);
    const own = (await volumes()).filter((name) => /-3(-claude)?$/.test(name));
    expect(own).toHaveLength(2);
    await docker('volume', 'rm', ...own);
    await expect(clones.open(source)).rejects.toThrow(/no such volume/i);
  });
});

describe('the commits in a volume', () => {
  it('reach the mirror, and nothing that the clone names runs', async () => {
    const hooks = ['reference-transaction', 'pre-receive', 'update', 'post-update', 'pre-push'];
    const settings = ['core.fsmonitor', 'core.sshCommand', 'uploadpack.packObjectsHook'];
    const last = await inJob(
      '1',
      `echo a > a.txt; git add a.txt; git commit --quiet --message Mine; git rev-parse HEAD
      printf '#!/bin/sh\\necho ran >> /work/ran\\n' > /work/evil; chmod +x /work/evil
      for hook in ${hooks.join(' ')}; do cp /work/evil .git/hooks/$hook; done
      for setting in ${settings.join(' ')}; do git config $setting /work/evil; done
      rm -f /work/ran`,
    );
    const changes = { files: 1, added: 1, removed: 0 };
    expect(await clones.collect(sourceOf('1'), null)).toEqual({ commit: last, changes });
    expect(await inJob('1', 'ls /work')).not.toContain('ran');
    // They do run for whoever uses git inside the clone.
    await inJob('1', 'git status; git branch other');
    expect(await inJob('1', 'ls /work')).toContain('ran');
  });

  it('come with a spec that is a file, and nothing else in its place', async () => {
    const spec = () => clones.readInput(sourceOf('2'), 'SPEC.md');
    await inJob('2', 'echo "# Spec" > /work/inputs/SPEC.md');
    expect(await spec()).toBe('# Spec\n');
    await inJob('2', 'ln -sf /etc/passwd /work/inputs/SPEC.md');
    expect(await spec()).toBeNull();
    await inJob('2', 'rm /work/inputs/SPEC.md; mkfifo /work/inputs/SPEC.md');
    expect(await spec()).toBeNull();
  });
});

/** Runs a program that goes on until its container is removed. */
const stillRunning = (containers: Containers | undefined) =>
  runInside(must(containers, 'Not in Docker').agent, ['sleep', '300']).catch(() => 'ended');

const running = (jobId: string) => {
  const labels = [`label=${HOME_LABEL}=${dataDir}`, `label=${JOB_LABEL}=${jobId}`];
  return docker('ps', '--quiet', ...labels.flatMap((label) => ['--filter', label]));
};

describe('removing a job', () => {
  it("ends its containers, and leaves those of other jobs and the job's diff", async () => {
    const source = sourceOf('4');
    const { containers } = await clones.open(source);
    await inJob('4', 'echo b > b.txt; git add b.txt; git commit --quiet --message More');
    const { commit } = await clones.collect(source, null);
    const other = (await clones.open(sourceOf('1'))).containers;
    const still = [containers, other].map(stillRunning);
    for (const jobId of ['1', '4']) await expect.poll(() => running(jobId)).not.toBe('');
    expect(await files.kept()).toContain('4');

    await files.remove('4');
    expect(await still[0]).toBe('ended');
    expect(await files.kept()).not.toContain('4');
    expect(files.isMade('4')).toBe(false);
    expect(await running('1')).not.toBe('');
    expect(await files.kept()).toContain('1');
    const diff = await clones.diff(source, { from: null, to: commit });
    expect(diff.files.map((file) => file.path)).toEqual(['b.txt']);
    await files.remove('1');
    expect(await still[1]).toBe('ended');
  });
});
