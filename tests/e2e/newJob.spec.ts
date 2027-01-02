import { readdirSync } from 'node:fs';
import path from 'node:path';

import { expect } from '@playwright/test';

import { runOf } from './activity';
import { runLeo } from './leoProcess';
import { expectAccessible, test } from './leoTest';
import { leoEnv, patcher, poster, prepare, status } from './realJob';
import { git } from './toyRepository';

const HERE = import.meta.dirname;

/** Leo with everything it can reach played by stand-ins: GitHub's CLI, Linear and Notion. */
test.use({
  leoEnv: {
    ...leoEnv,
    PATH: `${path.join(HERE, 'bin')}:${process.env['PATH'] ?? ''}`,
    NODE_OPTIONS: `--import=${path.join(HERE, 'fakeServices.ts')}`,
  },
});

const PAGES = ['a', 'b'].map(
  (digit) => `https://www.notion.so/${digit.repeat(8)}0000400080${'0'.repeat(14)}`,
);

const JOB = {
  template: 'implement-feature',
  inputs: { ticket: ['LIN-482'], docs: PAGES, repo: ['toy'] },
  baseBranch: 'next',
  maxRounds: 4,
  notes: 'Keep the signature.',
  approveSpec: true,
};

test('a job goes from a ticket to a commit, past its owner', async ({
  home,
  leo,
  ownersPage: page,
}) => {
  test.slow();
  const { toy } = prepare(home, '');
  git(toy, 'switch', '--quiet', '--create', 'next');
  const author = ['-c', 'user.name=Owner', '-c', 'user.email=owner@example.com'];
  git(toy, ...author, 'commit', '--quiet', '--allow-empty', '--message', 'Next');
  git(toy, 'switch', '--quiet', 'main');
  await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');

  const patch = patcher(page, leo.link);
  const switchOn = (service: string, config: object) =>
    patch(`/api/integrations/${service}`, { isEnabled: true, config });
  const refused = await switchOn('linear', { apiKey: 'lin_api_wrong' });
  expect(await refused.json()).toMatchObject({ error: 'Linear does not accept the API key' });
  expect((await switchOn('linear', { apiKey: 'lin_api_right' })).ok()).toBe(true);
  expect((await switchOn('notion', { token: 'ntn_right' })).ok()).toBe(true);
  expect((await switchOn('github', { token: 'ghp_right', owner: 'acme' })).ok()).toBe(true);

  const start = async (changes: object = {}) => {
    const response = await poster(page, leo.link)('/api/jobs', { ...JOB, ...changes });
    return { status: response.status(), body: (await response.json()) as unknown };
  };
  expect(await start({ baseBranch: 'gone' })).toMatchObject({
    status: 400,
    body: { fields: { baseBranch: 'acme/toy has no branch "gone"' } },
  });
  expect(await start({ inputs: { ...JOB.inputs, ticket: ['LIN-1'] } })).toMatchObject({
    status: 400,
    body: { fields: { ticket: 'Linear has no ticket "LIN-1"' } },
  });
  expect(await start()).toEqual({ status: 201, body: { id: '1' } });

  // The agent had the ticket, both pages and the notes, and then the job waits for its owner.
  await page
    .getByRole('link', { name: /Fix sum/ })
    .first()
    .click();
  const panel = page.getByRole('region', { name: 'Needs you' });
  await expect(panel.getByRole('heading', { name: 'Approve the spec?' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(status(page, 'Plan')).toBeVisible();
  const spec = panel.getByRole('definition');
  await expect(spec).toHaveCount(1);
  for (const text of ['House style says', 'Numbers says', 'sum(1, 2) is 3', 'Keep the signature']) {
    await expect(spec).toContainText(text);
  }
  await expectAccessible(page);

  await panel.getByRole('textbox', { name: 'What should change' }).fill('Say why');
  await panel.getByRole('button', { name: 'Send back to Spec' }).click();
  await expect(spec).toContainText('It takes: Send back to Spec. Say why.', { timeout: 30_000 });
  await panel.getByRole('button', { name: 'Approve' }).click();
  await expect(status(page, 'Done')).toBeVisible({ timeout: 30_000 });
  await expect(runOf(page, 'Spec round 1 Done').header).toBeVisible();

  const about = page.getByRole('complementary', { name: 'About the job' });
  await expect(about.getByRole('link', { name: /LIN-482/ })).toHaveAttribute(
    'href',
    'https://linear.app/acme/issue/LIN-482/fix-sum',
  );
  const mirrors = path.join(home, 'mirrors');
  const mirror = path.join(mirrors, readdirSync(mirrors)[0] ?? '');
  expect(git(mirror, 'log', '--format=%s', 'refs/leo/base/1')).toBe('Next\nStart');
});
