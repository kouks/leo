import { expect, type Page } from '@playwright/test';

/** What the job on screen did. */
export const activityOf = (page: Page) => page.getByRole('list', { name: 'Activity' });

/** The card of a step, above it. */
export const cardOf = (page: Page, step: string) =>
  page
    .getByRole('group', { name: 'Steps' })
    .getByRole('listitem')
    .filter({ has: page.getByText(step, { exact: true }) });

/** A run of a step there, by all that its name says: what opens it, what it made, and its lines. */
export const runOf = (page: Page, name: string) => {
  const button = page.getByRole('button', { name, exact: true });
  const run = activityOf(page).getByRole('listitem').filter({ has: button });
  // Its checks are a list too, above its lines.
  const lines = run.getByRole('list').last().getByRole('listitem');
  return { run, header: run.getByRole('button', { name, exact: true }), lines };
};

/** Opens the run that wrote the spec, which has to say this. */
export const expectSpec = async (page: Page, text: string) => {
  const { run, header } = runOf(page, 'Spec Done');
  await header.click();
  await expect(run.getByText(text)).toBeVisible();
};
