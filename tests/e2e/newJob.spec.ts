import { readdirSync } from 'node:fs';
import path from 'node:path';

import { expect } from '@playwright/test';

import { runOf } from './activity';
import { runLeo } from './leoProcess';
import { expectAccessible, test } from './leoTest';
import { leoEnv, patcher, prepare, servicesEnv, status } from './realJob';
import { git } from './toyRepository';

test.use({ leoEnv: { ...leoEnv, ...servicesEnv } });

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

  await page.getByRole('link', { name: 'New job' }).first().click();
  const start = page.getByRole('button', { name: /^Start/ });
  const ticket = page.getByRole('textbox', { name: 'Linear ticket' });
  await ticket.fill('LIN-1');
  await expect(ticket).toHaveAccessibleDescription(/Linear has no ticket "LIN-1"/);
  await expect(ticket).toHaveAttribute('aria-invalid', 'true');
  await expect(start).toBeDisabled();
  await expectAccessible(page);
  await ticket.fill('LIN-482');
  await expect(ticket).toHaveAccessibleDescription('Fix sum');
  await page.getByRole('button', { name: /GitHub repository/ }).click();
  await page.getByRole('searchbox').fill('toy');
  await expectAccessible(page);
  await page.getByRole('option', { name: 'acme/toy' }).click();

  const add = page.getByRole('button', { name: 'Add Notion pages' });
  await add.click();
  for (const name of ['House style', 'Numbers']) await page.getByRole('option', { name }).click();
  await page.keyboard.press('Escape');
  const remove = page.getByRole('button', { name: 'Remove Numbers' });
  await remove.click();
  await expect(remove).toBeHidden();
  await expect(add).toBeFocused();
  await add.click();
  await page.getByRole('option', { name: 'Numbers' }).click();
  await page.keyboard.press('Escape');

  const branch = page.getByRole('textbox', { name: 'Base branch' });
  await branch.fill('gone');
  await page.getByRole('textbox', { name: 'Max rounds' }).fill('4');
  await page.getByRole('textbox', { name: 'Notes' }).fill('Keep the signature.');
  await start.click();
  await expect(branch).toHaveAccessibleDescription(/acme\/toy has no branch "gone"/);
  await expect(branch).toBeFocused();
  await expectAccessible(page);
  await branch.fill('next');
  await start.click();
  await expect(page).toHaveURL(/\/jobs\/1$/);

  // The agent had the ticket, both pages and the notes, and then the job waits for its owner.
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
  // Nobody knows a page by its ID.
  await expect(about.getByRole('link', { name: 'Notion: House style' })).toBeVisible();
  const mirrors = path.join(home, 'mirrors');
  const mirror = path.join(mirrors, readdirSync(mirrors)[0] ?? '');
  expect(git(mirror, 'log', '--format=%s', 'refs/leo/base/1')).toBe('Next\nStart');
});
