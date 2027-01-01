import type { Page } from '@playwright/test';

/** The Activity tab of the job on screen. */
export const activityOf = (page: Page) => page.getByRole('tabpanel', { name: 'Activity' });

/** A run of a step there, by all that its name says: what opens it, what it made, and its lines. */
export const runOf = (page: Page, name: string) => {
  const button = page.getByRole('button', { name, exact: true });
  const run = activityOf(page).getByRole('listitem').filter({ has: button });
  // Its checks are a list too, above its lines.
  const lines = run.getByRole('list').last().getByRole('listitem');
  return { run, header: run.getByRole('button', { name, exact: true }), lines };
};
