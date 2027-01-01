import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';

import { fixtureStore } from '@/data/leoFixture';
import type { Connection } from '@/data/leoState';
import { LeoContext } from '@/data/useLeo';

import { App } from './App';

const open = (connection: Connection = 'live') =>
  render(
    <LeoContext value={fixtureStore({ connection })}>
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
  open(connection);
  const [status] = screen.getAllByRole('status');
  expect(status?.textContent).toBe(words);
});

it('says how to get back in once the session has expired', () => {
  open('expired');
  expect(heading()).toBe('Session expired');
  expect(screen.getByRole('main').textContent).toContain('Open the link that leo serve printed');
});
