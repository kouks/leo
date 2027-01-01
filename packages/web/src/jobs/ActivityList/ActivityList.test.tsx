import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { Activity } from '@leo/core/activity';
import { must } from '@leo/core/assert';

import { activityOf, SENT_BACK_TWICE, SPEC_RUN, WORKING_RUN } from '@/data/activityFixture';
import { jobOf, TEMPLATE } from '@/data/leoFixture';

import { ActivityList } from './ActivityList';

/** Shows what a job did, and returns the items of the list without what is in them. */
const show = (activity: readonly Activity[], opened: Readonly<Record<number, boolean>> = {}) => {
  const more = { steps: TEMPLATE.steps, job: jobOf(), opened, onOpenChange: vi.fn() };
  const { container } = render(<ActivityList activity={activity} {...more} />);
  return [...(container.firstElementChild?.children ?? [])] as HTMLElement[];
};
const isOpen = (name: string) => screen.getByRole('button', { name }).ariaExpanded === 'true';

it('shows at a glance how often a job was sent back, and why', () => {
  const items = show(SENT_BACK_TWICE);
  const names = [
    'Build round 3 Working',
    'Review Changes requested Back to Build',
    'Checks round 2 Passed',
    'Build round 2 Done',
    'Checks round 1 Failed Back to Build',
    'Build round 1 Done',
  ];
  expect(items).toHaveLength(names.length);
  const headers = names.map((name, index) =>
    within(must(items[index], 'There is an item')).getByRole('button', { name }),
  );
  expect(headers[1]?.textContent).toContain('The limiter also counts successful logins');
  expect(headers[4]?.textContent).toContain('1 of 212 tests failed');
});

it('has what happened to the job between the runs', () => {
  const activity = activityOf([SPEC_RUN, 'Paused by you', 'Resumed', WORKING_RUN]);
  expect(show(activity).map(({ textContent }) => textContent.trim())).toEqual([
    expect.stringMatching(/^Build round 3/),
    expect.stringMatching(/^\d\d:36Resumed$/),
    expect.stringMatching(/^\d\d:35Paused by you$/),
    expect.stringMatching(/^Spec/),
  ]);
});

it('opens the run at work, unless the owner has shut it', () => {
  const activity = activityOf([SPEC_RUN, WORKING_RUN]);
  show(activity);
  expect(isOpen('Build round 3 Working')).toBe(true);
  expect(isOpen('Spec Done')).toBe(false);
});

it('opens what the owner opened, and shuts what they shut', () => {
  const activity = activityOf([SPEC_RUN, WORKING_RUN]);
  show(activity, { 1: true, 5: false });
  expect(isOpen('Build round 3 Working')).toBe(false);
  expect(isOpen('Spec Done')).toBe(true);
});
