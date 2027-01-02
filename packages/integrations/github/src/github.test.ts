import type { ActionContext } from '@leo/integrations-sdk/defineIntegration';
import { expect, it, vi } from 'vitest';

import { comment } from './comment';
import { CONTEXT, standInGh } from './ghFixture';
import { github } from './github';
import { readFile } from './readFile';

const ACTION: ActionContext = {
  ...CONTEXT,
  key: '5b8f0000-0000-4000-8000-000000000001',
  say: () => Promise.resolve(),
};
const MARK = `<!-- leo:${ACTION.key} -->`;
const COMMENTS = 'repos/acme/web/issues/12/comments';

it("uses the owner's own login, or a token that no argument shows", async () => {
  const calls = standInGh({ 'api user': { out: 'ada\n' } });
  await github.check?.(CONTEXT);
  await github.check?.({ ...CONTEXT, config: { token: 'ghp_1' } });
  expect(calls().map(({ token }) => token)).toEqual([undefined, 'ghp_1']);
  expect(JSON.stringify(calls().map(({ args }) => args))).not.toContain('ghp_1');
});

it('says what is missing when GitHub cannot be used', async () => {
  standInGh({ 'api user': { code: 4, err: 'To get started with GitHub CLI, please run: …' } });
  await expect(github.check?.(CONTEXT)).rejects.toThrow('run `gh auth login`, or save a token');
  vi.stubEnv('PATH', '/nowhere');
  await expect(github.check?.(CONTEXT)).rejects.toThrow('GitHub CLI is not installed');
});

it('reads a file, as it is at a branch', async () => {
  const calls = standInGh({ api: { out: '# Hi\n' } });
  const file = { repository: 'acme/web', path: '/docs/a b?.md' };
  expect(await readFile.run({ ...file, ref: 'feat/x&y' }, CONTEXT)).toBe('# Hi\n');
  await readFile.run(file, CONTEXT);
  const at = 'repos/acme/web/contents/docs/a%20b%3F.md';
  expect(calls().map(({ args }) => args[1])).toEqual([`${at}?ref=feat%2Fx%26y`, at]);
});

it('reads files of repositories alone', async () => {
  const calls = standInGh({});
  const wrong = { repository: '../user', path: 'README.md' };
  await expect(readFile.run(wrong, CONTEXT)).rejects.toThrow('not the name of a repository');
  const outside = { repository: 'acme/web', path: '../../../../user' };
  await expect(readFile.run(outside, CONTEXT)).rejects.toThrow('not a file of a repository');
  expect(calls()).toEqual([]);
});

it('comments once, however often it is tried', async () => {
  const text = { on: 'https://github.com/acme/web/pull/12', body: 'Done: `$(rm x)`' };
  const calls = standInGh({
    [`api ${COMMENTS}?per_page=100`]: { out: 'Earlier\n' },
    [`api ${COMMENTS} --method POST`]: {},
  });
  expect(await comment.run(text, ACTION)).toBe('ok');
  const sent = calls()[1];
  expect(sent?.args).toEqual(['api', COMMENTS, '--method', 'POST', '--silent', '--input', '-']);
  expect(JSON.parse(sent?.input ?? '')).toEqual({ body: `${text.body}\n\n${MARK}` });

  const again = standInGh({ [`api ${COMMENTS}?`]: { out: `Earlier\n${text.body}\n\n${MARK}\n` } });
  expect(await comment.run(text, ACTION)).toBe('ok');
  expect(again()).toHaveLength(1);
});

it('comments on nothing else', async () => {
  const calls = standInGh({});
  await expect(comment.run({ on: 'acme/web', body: 'Hi' }, ACTION)).rejects.toThrow('"acme/web"');
  expect(calls()).toEqual([]);
});
