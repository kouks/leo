import { chmodSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { JobDiff } from '@leo/core/api';
import type { ChangeCount } from '@leo/core/executor';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { commit, git, makeRepository } from './gitFixture';
import { type Mirror, openMirror } from './mirror';
import { readDiff } from './readDiff';

const LINES = Array.from({ length: 20 }, (_, index) => `line ${index + 1}`);
const BINARY = '\0\u0001\u0002';

let made: ReturnType<typeof makeRepository>;
let mirror: Mirror;
beforeEach(() => {
  made = makeRepository();
  mirror = openMirror(path.join(made.folder, 'mirror.git'));
});
afterEach(() => {
  rmSync(made.folder, { recursive: true });
});

const inRepository = (file: string) => path.join(made.repository, file);

/** What changes when `change` runs on a repository with these files. */
const diffOf = async (
  files: Readonly<Record<string, string>>,
  change: () => unknown,
): Promise<JobDiff & { readonly count: ChangeCount }> => {
  if (Object.keys(files).length > 0) commit(made.repository, files);
  const before = git(made.repository, 'rev-parse', 'HEAD');
  change();
  git(made.repository, 'add', '--all');
  git(made.repository, 'commit', '--quiet', '--message', 'Change');
  const after = git(made.repository, 'rev-parse', 'HEAD');
  await mirror.fetch(made.repository, { 'refs/heads/main': 'refs/heads/main' });
  return { ...(await mirror.diff(before, after)), count: await mirror.count(before, after) };
};

const write = (files: Readonly<Record<string, string>>) => () => {
  for (const [file, text] of Object.entries(files)) writeFileSync(inRepository(file), text);
};

describe('a diff', () => {
  it('numbers the lines of each hunk on both sides', async () => {
    const changed = LINES.with(1, 'two').toSpliced(17, 1).join('\n');
    const { files, isCut } = await diffOf(
      { 'a.txt': LINES.join('\n') },
      write({ 'a.txt': changed }),
    );
    expect(isCut).toBe(false);
    expect(files).toMatchObject([{ path: 'a.txt', status: 'modified', added: 1, removed: 2 }]);
    const [first, second, ...others] = files[0]?.hunks ?? [];
    expect(others).toEqual([]);
    expect(first).toEqual([
      { kind: 'context', old: 1, new: 1, text: 'line 1' },
      { kind: 'delete', old: 2, new: null, text: 'line 2' },
      { kind: 'add', old: null, new: 2, text: 'two' },
      { kind: 'context', old: 3, new: 3, text: 'line 3' },
      { kind: 'context', old: 4, new: 4, text: 'line 4' },
      { kind: 'context', old: 5, new: 5, text: 'line 5' },
    ]);
    expect(second?.slice(2, 5)).toEqual([
      { kind: 'context', old: 17, new: 17, text: 'line 17' },
      { kind: 'delete', old: 18, new: null, text: 'line 18' },
      { kind: 'context', old: 19, new: 18, text: 'line 19' },
    ]);
  });

  it('says what became of each file', async () => {
    const text = LINES.join('\n');
    const { files, count } = await diffOf(
      {
        'gone.txt': 'a\n',
        'moved.txt': text,
        'same.txt': `${text}\n`,
        'run.sh': 'a\n',
        link: 'a\n',
      },
      () => {
        rmSync(inRepository('gone.txt'));
        rmSync(inRepository('link'));
        symlinkSync('run.sh', inRepository('link'));
        renameSync(inRepository('same.txt'), inRepository('other.txt'));
        renameSync(inRepository('moved.txt'), inRepository('new.txt'));
        write({ 'new.txt': `${text}!`, 'empty.txt': '', 'logo.png': BINARY })();
        chmodSync(inRepository('run.sh'), 0o755);
      },
    );
    const seen = files.map(({ hunks, ...file }) => ({ ...file, hunks: hunks?.length ?? null }));
    const none = { added: 0, removed: 0, hunks: 0 };
    expect(seen).toEqual([
      { path: 'empty.txt', status: 'added', ...none },
      { path: 'gone.txt', status: 'deleted', added: 0, removed: 1, hunks: 1 },
      // It was a file, and is a link now.
      { path: 'link', status: 'modified', added: 1, removed: 1, hunks: null },
      { path: 'logo.png', status: 'added', added: null, removed: null, hunks: null },
      { path: 'new.txt', oldPath: 'moved.txt', status: 'renamed', added: 1, removed: 1, hunks: 1 },
      { path: 'other.txt', oldPath: 'same.txt', status: 'renamed', ...none },
      { path: 'run.sh', status: 'modified', ...none },
    ]);
    expect(count).toEqual({ files: 7, added: 2, removed: 3 });
  });

  it('takes any name and any line for what it is', async () => {
    const names = ['ž "a"\n+b\t.txt', ':100 1 a b M', '--output=x', '$(touch x)'];
    const line = '\rdiff --git a/x b/x\u2028index 1..2\r@@ -1 +1 @@';
    const all = Object.fromEntries(names.map((name) => [name, `${line}\n`]));
    const { files } = await diffOf({}, write(all));
    expect(files.map(({ path: name }) => name).sort()).toEqual([...names].sort());
    for (const { hunks } of files) {
      expect(hunks).toEqual([[{ kind: 'add', old: null, new: 1, text: line }]]);
    }
  });

  it('lets no repository hide a change or run a program', async () => {
    const proof = path.join(made.folder, 'ran');
    git(made.repository, 'config', 'diff.spy.command', `touch ${proof}`);
    git(made.repository, 'config', 'diff.spy.textconv', `touch ${proof}`);
    const attributes = '*.js -diff\n*.ts diff=spy\n*.txt binary\n';
    const { files, count } = await diffOf(
      { '.gitattributes': attributes, 'a.js': '1\n', 'a.ts': '1\n', 'a.txt': '1\n' },
      write({ 'a.js': '2\n', 'a.ts': '2\n', 'a.txt': '2\n' }),
    );
    expect(files.map(({ added, hunks }) => [added, hunks?.length])).toEqual(
      Array.from({ length: 3 }, () => [1, 1]),
    );
    expect(count).toEqual({ files: 3, added: 3, removed: 3 });
    expect(() => git(made.folder, 'hash-object', proof)).toThrow();
  });
});

describe('a diff that is too long', () => {
  const long = (length: number) => `${'x'.repeat(99)}\n`.repeat(length / 100);

  it('has no hunks for a very long file, and all of the others', async () => {
    const all = { 'a.lock': long(120_000), 'b.csv': long(11_000_000), 'c.ts': 'one\n' };
    const { files, isCut, count } = await diffOf({}, write(all));
    expect(count).toEqual({ files: 3, added: 111_201, removed: 0 });
    expect(files.map(({ path: name, added, hunks }) => [name, added, hunks?.length])).toEqual([
      ['a.lock', 1200, undefined],
      ['b.csv', 110_000, undefined],
      ['c.ts', 1, 1],
    ]);
    expect(isCut).toBe(false);
  });

  it('says so when it leaves out hunks that would fit on their own', async () => {
    const names = Array.from({ length: 12 }, (_, index) => `${index + 10}.ts`);
    const all = Object.fromEntries(names.map((name) => [name, `${name}\n${long(90_000)}`]));
    const { files, isCut } = await diffOf({}, write(all));
    // Ten of them make up most of the million characters there is room for.
    expect(files.map(({ hunks }) => hunks !== null)).toEqual(names.map((_, index) => index < 10));
    expect(isCut).toBe(true);
  });

  it('leaves out the file that git was cut off in', () => {
    const whole = (text: string) => ({ text, isWhole: true });
    const text = 'diff --git a/a.ts b/a.ts\nindex 11..22 100644\n@@ -1 +1,2 @@\n one\n+tw';
    const raw = whole(':100644 100644 11 22 M\0a.ts\0');
    const numstat = whole('1\t0\ta.ts\0');
    expect(readDiff({ raw, numstat, patch: whole(text) }).files[0]?.hunks).toHaveLength(1);
    expect(readDiff({ raw, numstat, patch: { text, isWhole: false } })).toEqual({
      files: [{ path: 'a.ts', status: 'modified', added: 1, removed: 0, hunks: null }],
      isCut: true,
    });
  });

  it('says so when there are too many files, or more than Leo reads', async () => {
    const many = Object.fromEntries(Array.from({ length: 1001 }, (_, n) => [`${n}.ts`, `${n}\n`]));
    const { files, isCut, count } = await diffOf({}, write(many));
    expect([files.length, isCut, count.files]).toEqual([1000, true, 1001]);

    const big = Object.fromEntries(
      Array.from({ length: 12 }, (_, n) => [`big${n}.csv`, `${n}\n${long(900_000)}`]),
    );
    const rest = await diffOf({}, write({ ...big, 'z.ts': 'one\n' }));
    expect(rest.files.at(-1)).toMatchObject({ path: 'z.ts', added: 1, hunks: null });
    expect(rest.isCut).toBe(true);
  });
});
