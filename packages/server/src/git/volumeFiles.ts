import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { docker, lineInside, runInside } from '@leo/runner/docker/docker';
import { HOME_LABEL, JOB_LABEL } from '@leo/runner/docker/labels';
import { removeLeftContainers } from '@leo/runner/docker/leftContainers';

import { MAX_BYTES } from './agentFile';
import { folderOf, inDocker, type JobFiles } from './jobFiles';
import {
  CLONE,
  INPUTS,
  type JobVolumes,
  jobVolumes,
  type JobVolumesOptions,
  SESSIONS,
} from './jobVolumes';
import { AUTHOR, type Remote } from './mirror';

/** Reads the files by name from its input. */
const WRITE_INPUTS = `
const fs = require('node:fs');
fs.mkdirSync('${INPUTS}');
for (const [name, content] of Object.entries(JSON.parse(fs.readFileSync(0, 'utf8')))) {
  fs.writeFileSync('${INPUTS}/' + name, content);
}`;

/** Makes the clone that git then sends a branch to. Git adds the folder, as it does for a server. */
const RECEIVE = [
  'git init --quiet --initial-branch="$1" "$2"',
  'cd "$2"',
  ...AUTHOR.map((setting) => `git config ${setting.replace('=', ' ')}`),
  // Checks out what it gets.
  'exec git -c receive.denyCurrentBranch=updateInstead receive-pack .',
].join(' && ');

/** Not for a link or a pipe, which an agent may have put there. */
const READ = `[ -f "$1" ] && [ ! -L "$1" ] && head -c ${MAX_BYTES} -- "$1"; true`;

/** How git reaches the clone. A new one is made with `branch` checked out. */
const cloneIn = ({ helper }: JobVolumes, branch = ''): Remote => ({
  dir: CLONE,
  uploadPack: lineInside(helper, ['git', 'upload-pack']),
  receivePack: lineInside(helper, ['sh', '-c', RECEIVE, 'sh', branch]),
});

const makeVolumes = async ({ names, labels }: JobVolumes): Promise<void> => {
  await docker('volume', 'rm', '--force', ...names);
  const labelled = Object.entries(labels).flatMap(([key, value]) => ['--label', `${key}=${value}`]);
  for (const name of names) await docker('volume', 'create', ...labelled, name);
};

/**
 * Docker volumes, which only containers can reach. Leo reads and writes them through small ones with
 * no network and no token, and never runs a program of its own on them.
 */
export const volumeFiles = (options: JobVolumesOptions): JobFiles => {
  const { dataDir } = options;
  const of = (jobId: string) => jobVolumes(options, jobId);
  return {
    isMade: (jobId) => existsSync(inDocker(dataDir, jobId)),
    make: async (jobId, { inputs, mirror, branch }) => {
      const volumes = of(jobId);
      await makeVolumes(volumes);
      await runInside(volumes.helper, ['node', '-e', WRITE_INPUTS], JSON.stringify(inputs));
      await mirror.send(branch, cloneIn(volumes, branch));
      mkdirSync(folderOf(dataDir, jobId), { recursive: true });
      writeFileSync(inDocker(dataDir, jobId), '');
    },
    open: async (jobId) => {
      const { names, helper, containers } = of(jobId);
      // Docker would make a new, empty one in place of one that is gone.
      await docker('volume', 'inspect', ...names);
      const files = (await runInside(helper, ['ls', INPUTS])).split('\n').filter(Boolean);
      return { dir: CLONE, home: SESSIONS, inputs: INPUTS, files, containers };
    },
    clone: (jobId) => cloneIn(of(jobId)),
    readInput: async (jobId, name) => {
      const file = `${INPUTS}/${name}`;
      const text = await runInside(of(jobId).helper, ['sh', '-c', READ, 'sh', file]);
      return text === '' ? null : text;
    },
    isElsewhere: (jobId) => existsSync(path.join(folderOf(dataDir, jobId), 'work')),
    kept: async () => {
      const ofLeo = ['--filter', `label=${HOME_LABEL}=${dataDir}`];
      const format = ['--format', `{{.Label "${JOB_LABEL}"}}`];
      const ids = await docker('volume', 'ls', ...ofLeo, ...format);
      return [...new Set(ids.split('\n').filter(Boolean))];
    },
    remove: async (jobId) => {
      await removeLeftContainers(dataDir, jobId);
      await docker('volume', 'rm', '--force', ...of(jobId).names);
      rmSync(inDocker(dataDir, jobId), { force: true });
    },
  };
};
