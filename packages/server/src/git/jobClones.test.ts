import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { commit, git, makeRepository } from './gitFixture';
import { branchOf, createJobClones, type JobClones, type JobSource } from './jobClones';
import { hostFiles } from './jobFiles';

let acme: ReturnType<typeof makeRepository>;
let clones: JobClones;

beforeEach(() => {
  acme = makeRepository();
  clones = createJobClones(acme.dataDir, hostFiles(acme.dataDir));
});

afterEach(() => {
  rmSync(acme.folder, { recursive: true });
});

const sourceOf = (jobId: string, rest: Partial<JobSource> = {}): JobSource => ({
  jobId,
  name: 'CSV export',
  repository: acme.repository,
  ...rest,
});

/** Opens a job's clone and returns its folder. */
const open = async (source: JobSource): Promise<string> => (await clones.open(source)).dir;

const mirrorDir = () => {
  const mirrors = path.join(acme.dataDir, 'mirrors');
  expect(readdirSync(mirrors)).toHaveLength(1);
  return path.join(mirrors, readdirSync(mirrors)[0] ?? '');
};

describe("a job's clone", () => {
  it('is on a branch of its own, from the branch the repository is on', async () => {
    const { dir, home, inputs, base } = await clones.open(sourceOf('14'));
    expect(git(dir, 'branch', '--show-current')).toBe('leo/14-csv-export');
    expect(git(dir, 'rev-parse', 'HEAD')).toBe(acme.first);
    expect(base).toBe(acme.first);
    expect(readFileSync(path.join(dir, 'README.md'), 'utf8')).toBe('# Acme\n');
    expect([home, inputs].map((folder) => readdirSync(folder))).toEqual([[], []]);
  });

  it('comes with what the job was given, and later keeps what the steps made of it', async () => {
    const source = sourceOf('1', { inputs: { 'ticket.md': 'Export it' } });
    const { inputs, files } = await clones.open(source);
    expect(files).toEqual(['ticket.md']);
    const ticket = path.join(inputs, 'ticket.md');
    expect(readFileSync(ticket, 'utf8')).toBe('Export it');
    writeFileSync(ticket, 'Changed');
    await clones.open(source);
    expect(await clones.readInput(source, 'ticket.md')).toBe('Changed');
    expect(await clones.readInput(source, 'SPEC.md')).toBeNull();
  });

  it('can be asked for a branch that is there', async () => {
    git(acme.repository, 'branch', 'feat/next');
    const has = (branch: string) => clones.hasBranch(acme.repository, branch);
    expect(await Promise.all(['main', 'feat/next', 'next', 'gone'].map(has))).toEqual([
      true,
      true,
      false,
      false,
    ]);
    await expect(clones.hasBranch(path.join(acme.folder, 'no'), 'main')).rejects.toThrow('git');
  });

  it('starts from another branch when asked', async () => {
    git(acme.repository, 'switch', '--quiet', '--create', 'next');
    const next = commit(acme.repository, { 'next.txt': 'next' });
    git(acme.repository, 'switch', '--quiet', 'main');
    const dir = await open(sourceOf('1', { baseBranch: 'next' }));
    expect(git(dir, 'rev-parse', 'HEAD')).toBe(next);
    await expect(open(sourceOf('2', { baseBranch: 'gone' }))).rejects.toThrow('refs/heads/gone');
  });

  it('starts from the newest commit, also when the repository has had a job before', async () => {
    await open(sourceOf('1'));
    const second = commit(acme.repository, { 'second.txt': '2' });
    expect(git(await open(sourceOf('2')), 'rev-parse', 'HEAD')).toBe(second);
  });

  it('never sees another job, and nothing of it reaches the repository', async () => {
    const one = await open(sourceOf('1'));
    const late = commit(one, { 'one.txt': '1' });
    await clones.collect(sourceOf('1'), null);
    const two = await open(sourceOf('2', { name: 'Other' }));
    expect(existsSync(path.join(two, 'one.txt'))).toBe(false);
    expect(git(two, 'branch', '--all')).not.toContain('leo/1');
    expect(() => git(two, 'cat-file', '-e', late)).toThrow();
    expect(git(acme.repository, 'branch', '--all')).toBe('* main');
  });

  it('commits as Leo and cannot push', async () => {
    const dir = await open(sourceOf('1'));
    commit(dir, { 'a.txt': 'a' });
    expect(git(dir, 'log', '-1', '--format=%an <%ae>')).toBe('Leo <leo@localhost>');
    expect(() => git(dir, 'push')).toThrow('/dev/null');
  });

  it('is still there after a restart, with the work in it', async () => {
    const dir = await open(sourceOf('1'));
    writeFileSync(path.join(dir, 'draft.txt'), 'half done');
    clones = createJobClones(acme.dataDir, hostFiles(acme.dataDir));
    await clones.open(sourceOf('1'));
    expect(readFileSync(path.join(dir, 'draft.txt'), 'utf8')).toBe('half done');
  });

  it('is made again if Leo stopped halfway', async () => {
    const unfinished = path.join(acme.dataDir, 'jobs/1/work.unfinished');
    mkdirSync(path.join(unfinished, '.git'), { recursive: true });
    expect(git(await open(sourceOf('1')), 'rev-parse', 'HEAD')).toBe(acme.first);
    expect(existsSync(unfinished)).toBe(false);
  });

  it('can be made at the same time as others', async () => {
    const ids = ['1', '2', '3', '4'];
    const dirs = await Promise.all(ids.map((id) => open(sourceOf(id))));
    for (const dir of dirs) expect(git(dir, 'rev-parse', 'HEAD')).toBe(acme.first);
  });

  it('comes from a server through Leo alone, which keeps the credentials', async () => {
    const source = sourceOf('1', { repository: 'acme/web' });
    const log = path.join(acme.folder, 'asked');
    const locate = vi.fn(() =>
      Promise.resolve({
        url: `file://${acme.repository}`,
        credentialHelper: `!echo "$SECRET" >> ${log}; echo password=x; :`,
        env: { SECRET: 'tok_1' },
      }),
    );
    clones = createJobClones(acme.dataDir, hostFiles(acme.dataDir), locate);
    const { dir, base } = await clones.open(source);
    expect(base).toBe(acme.first);
    const commitOfAgent = commit(dir, { 'a.txt': 'a' });
    expect((await clones.collect(source, null)).commit).toBe(commitOfAgent);
    expect(locate.mock.calls).toEqual([['acme/web']]);

    // Git may go to the internet for it. This is as far as that goes here.
    const closed = { url: 'https://127.0.0.1:1/acme', credentialHelper: '!true' };
    locate.mockResolvedValueOnce({ ...closed, env: { SECRET: '' } });
    await expect(clones.open({ ...source, jobId: '2' })).rejects.toThrow('unable to access');
    for (const config of [path.join(dir, '.git/config'), path.join(mirrorDir(), 'config')]) {
      expect(readFileSync(config, 'utf8')).not.toMatch(/tok_1|credential|file:/);
    }
  });

  it('needs a repository', async () => {
    const repository = path.join(acme.folder, 'nothing');
    await expect(open(sourceOf('1', { repository }))).rejects.toThrow('not appear to be a git');
    const remote = sourceOf('2', { repository: 'ssh://example.com/acme' });
    await expect(open(remote)).rejects.toThrow("transport 'ssh' not allowed");
    const option = sourceOf('3', { repository: '--upload-pack=touch x' });
    await expect(open(option)).rejects.toThrow('blocked');
  });
});

describe("a job's commits", () => {
  it('are fetched into the mirror, also after the agent rewrote them', async () => {
    const dir = await open(sourceOf('1'));
    expect((await clones.collect(sourceOf('1'), null)).commit).toBe(acme.first);
    const first = commit(dir, { 'a.txt': 'a' });
    expect((await clones.collect(sourceOf('1'), acme.first)).commit).toBe(first);
    git(dir, 'commit', '--quiet', '--amend', '--message', 'Another');
    const second = git(dir, 'rev-parse', 'HEAD');
    expect((await clones.collect(sourceOf('1'), first)).commit).toBe(second);
    expect(git(mirrorDir(), 'log', '-1', '--format=%s', 'leo/1-csv-export')).toBe('Another');
    expect(git(mirrorDir(), 'rev-parse', 'refs/leo/base/1')).toBe(acme.first);
  });

  it('come with what changed since the ones before, which a rewrite does not lose', async () => {
    const source = sourceOf('1');
    const dir = await open(source);
    expect(await clones.collect(source, null)).toEqual({ commit: acme.first });
    const first = commit(dir, { 'a.txt': 'a\nb\n', 'b.txt': 'b\n' });
    const changes = { files: 2, added: 3, removed: 0 };
    expect(await clones.collect(source, null)).toEqual({ commit: first, changes });
    expect(await clones.collect(source, first)).toEqual({ commit: first });
    writeFileSync(path.join(dir, 'a.txt'), 'a\n');
    git(dir, 'commit', '--quiet', '--all', '--amend', '--message', 'Another');
    const second = git(dir, 'rev-parse', 'HEAD');
    const fix = { files: 1, added: 0, removed: 1 };
    expect(await clones.collect(source, first)).toEqual({ commit: second, changes: fix });

    // What git does by itself some weeks later.
    git(mirrorDir(), 'gc', '--quiet', '--prune=now');
    const diffOf = async (from: string | null, to: string) =>
      (await clones.diff(source, { from, to })).files.map((file) => [
        file.path,
        file.added,
        file.removed,
      ]);
    expect(await diffOf(null, first)).toEqual([
      ['a.txt', 2, 0],
      ['b.txt', 1, 0],
    ]);
    expect(await diffOf(first, second)).toEqual([['a.txt', 0, 1]]);
    expect(await diffOf(null, second)).toEqual([
      ['a.txt', 1, 0],
      ['b.txt', 1, 0],
    ]);
  });

  it('are fetched without running anything that the clone names', async () => {
    const dir = await open(sourceOf('1'));
    const last = commit(dir, { 'a.txt': 'a' });
    const ran = path.join(acme.folder, 'ran');
    const evil = path.join(acme.folder, 'evil');
    writeFileSync(evil, `#!/bin/sh\necho ran >> ${ran}\n`);
    chmodSync(evil, 0o755);
    const hooks = ['post-commit', 'post-checkout', 'reference-transaction', 'pre-auto-gc'];
    for (const hook of [...hooks, 'pre-receive', 'update', 'post-update', 'pre-push']) {
      writeFileSync(path.join(dir, '.git/hooks', hook), `#!/bin/sh\n${evil}\n`, { mode: 0o755 });
    }
    for (const setting of ['core.fsmonitor', 'core.sshCommand', 'uploadpack.packObjectsHook']) {
      git(dir, 'config', setting, evil);
    }
    rmSync(ran, { force: true });

    expect((await clones.collect(sourceOf('1'), null)).commit).toBe(last);
    expect(existsSync(ran)).toBe(false);

    // They do run for whoever uses git inside the clone.
    git(dir, 'commit', '--quiet', '--allow-empty', '--message', 'Mine');
    expect(existsSync(ran)).toBe(true);
  });

  it('are missed when the agent deleted its branch', async () => {
    const dir = await open(sourceOf('1'));
    git(dir, 'branch', '--move', 'mine');
    await expect(clones.collect(sourceOf('1'), null)).rejects.toThrow('leo/1-csv-export');
  });
});

it.each([
  ['CSV export', 'leo/7-csv-export'],
  ['  Fix: “add()” returns -1!  ', 'leo/7-fix-add-returns-1'],
  ['導出', 'leo/7'],
  ['a'.repeat(39) + ' bcd', `leo/7-${'a'.repeat(39)}`],
  ['../../etc/passwd; rm -rf', 'leo/7-etc-passwd-rm-rf'],
])('names the branch of "%s"', (name, branch) => {
  expect(branchOf({ jobId: '7', name })).toBe(branch);
});
