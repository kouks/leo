import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { Activity } from '@leo/core/activity';
import { must } from '@leo/core/assert';

import { activityOf, SENT_BACK_TWICE, SPEC_RUN, WORKING_RUN } from '@/data/activityFixture';
import { CONTROLS } from '@/data/controlsFixture';
import { fixtureStore, jobOf, TEMPLATE } from '@/data/leoFixture';
import { LOGIN, LOGIN_DIFFS, LOGIN_OPENED, LOGIN_UNREAD } from '@/data/loginFixture';
import { LeoContext } from '@/data/useLeo';

import { ActivityList, type ActivityListProps } from './ActivityList';

/** Shows what a job did, and returns the items of the list without what is in them. */
const show = (activity: readonly Activity[], props: Partial<ActivityListProps> = {}) => {
  const more = { steps: TEMPLATE.steps, job: jobOf(), opened: {}, onOpenChange: vi.fn() };
  const { container } = render(
    <LeoContext value={fixtureStore({ runDiffs: LOGIN_DIFFS })}>
      <ActivityList activity={activity} {...more} {...props} />
    </LeoContext>,
  );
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
  show(activity, { opened: { 1: true, 5: false } });
  expect(isOpen('Build round 3 Working')).toBe(false);
  expect(isOpen('Spec Done')).toBe(true);
});

it('has in each run what it made, and the message box in the one at work', () => {
  const items = show(LOGIN, {
    opened: LOGIN_OPENED,
    message: { controls: CONTROLS.running, text: '', onTextChange: vi.fn() },
    unread: LOGIN_UNREAD,
  }).map((item) => within(item));
  const headings = items.map((item) =>
    item.queryAllByRole('heading').map(({ textContent }) => textContent),
  );
  // The shut ones have none yet: Checks and Build, rounds 2 and 1.
  expect(headings).toEqual([[], [], ['Changes'], ['Checks'], [], ['Spec']]);
  expect(items[2]?.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
    expect.stringContaining('2 files, +4 −2'),
    'src/auth/limiter.ts +2 −1',
    'test/limiter.test.ts +2 −1',
  ]);
  const boxes = screen.getAllByRole('textbox');
  expect(boxes).toEqual([items[0]?.getByRole('textbox', { name: 'Message Review' })]);
  expect(screen.getAllByText('· not read yet')).toHaveLength(1);
});

it('says that a message between the runs was not read', () => {
  const activity = activityOf([SPEC_RUN, 'You: One more round']);
  const [message] = show(activity, { unread: [5] });
  expect(message?.textContent).toMatch(/You: One more round · not read yet$/);
});

it('points out every run of a step', () => {
  show(LOGIN, { lit: 'build' });
  const lit = screen.getAllByRole('button').filter(({ className }) => className.includes('lit'));
  expect(lit.map(({ textContent }) => textContent)).toEqual([
    expect.stringMatching(/^Build round 2/),
    expect.stringMatching(/^Build round 1/),
  ]);
});

it('tells which step the pointer is on', () => {
  const onLight = vi.fn();
  show(activityOf([SPEC_RUN, WORKING_RUN]), { onLight });
  fireEvent.pointerEnter(screen.getByRole('button', { name: 'Spec Done' }));
  expect(onLight.mock.calls).toEqual([['spec', true]]);
});
