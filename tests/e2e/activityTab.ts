import type { Page } from '@playwright/test';

/** The Activity tab of the job on screen. */
export const activityOf = (page: Page) => page.getByRole('tabpanel', { name: 'Activity' });

/** A run of a step there, by all that its name says: what opens it, and its lines. */
export const runOf = (page: Page, name: string) => {
  const header = page.getByRole('button', { name, exact: true });
  const item = activityOf(page).getByRole('listitem').filter({ has: header });
  return { header: item.getByRole('button'), lines: item.getByRole('listitem') };
};
