import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';

import { detailOf, fixtureStore, jobOf } from '@/data/leoFixture';
import type { LeoState } from '@/data/leoState';
import { LeoContext } from '@/data/useLeo';
import { navigate } from '@/navigation';

import { App } from './App';

const open = (state: Partial<LeoState> = {}) =>
  render(
    <LeoContext value={fixtureStore(state)}>
      <App />
    </LeoContext>,
  );

const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const dashboardLink = () => screen.getByRole('link', { name: 'Dashboard' });

beforeEach(() => {
  history.replaceState(null, '', '/');
});

it('opens on the dashboard and marks it in the menu', () => {
  open();
  expect(heading()).toBe('Dashboard');
  expect(screen.getByRole('navigation', { name: 'Main' }).contains(dashboardLink())).toBe(true);
  expect(dashboardLink().getAttribute('aria-current')).toBe('page');
  expect(document.title).toBe('Dashboard · Leo');
  expect(document.activeElement).toBe(document.body);
});

it('opens a job at its address', () => {
  history.replaceState(null, '', '/jobs/14');
  open({ details: { '14': detailOf() } });
  expect(heading()).toBe('CSV export');
});

it('says when there is no page at the address', () => {
  history.replaceState(null, '', '/nope');
  open();
  expect(heading()).toBe('Page not found');
  expect(dashboardLink().hasAttribute('aria-current')).toBe(false);
});

it('follows links without a page load, and the back button', async () => {
  history.replaceState(null, '', '/nope');
  open();
  fireEvent.click(dashboardLink());
  expect(location.pathname).toBe('/');
  expect(heading()).toBe('Dashboard');
  expect(document.activeElement).toBe(screen.getByRole('heading').closest('[tabindex]'));

  act(() => {
    history.back();
  });
  await waitFor(() => {
    expect(heading()).toBe('Page not found');
  });
});

it.each([
  ['connecting', ''],
  ['live', ''],
  ['lost', 'Reconnecting'],
] as const)('is quiet about the connection unless it is lost: %s', (connection, words) => {
  open({ connection });
  const [status] = screen.getAllByRole('status');
  expect(status?.textContent).toBe(words);
});

it('says how to get back in once the session has expired', () => {
  open({ connection: 'expired' });
  expect(heading()).toBe('Session expired');
  expect(screen.getByRole('main').textContent).toContain('Open the link that leo serve printed');
});

it('counts what waits for the owner in the menu', () => {
  const waitingOn = { kind: 'review', ask: 'Approve this change?' } as const;
  const waiting = { status: 'waiting', waitingOn } as const;
  open({ jobs: [jobOf(waiting), jobOf({ id: '12' }), jobOf({ id: '11', ...waiting })] });
  screen.getByRole('link', { name: /^Dashboard ?2 waiting for you$/ });
});

it('leads back from a job to the list it was opened from', () => {
  open({ details: { '14': detailOf() }, finished: { jobs: [jobOf()], hasMore: false } });
  const openFrom = (list: string) => {
    fireEvent.click(screen.getByRole('link', { name: list }));
    act(() => {
      navigate('/jobs/14');
    });
    const main = within(screen.getByRole('main'));
    return main.getAllByRole('link').map((link) => [link.ariaLabel, link.getAttribute('href')]);
  };
  expect(openFrom('History')).toEqual([['History', '/history']]);
  expect(openFrom('Dashboard')).toEqual([['Dashboard', '/']]);
});
