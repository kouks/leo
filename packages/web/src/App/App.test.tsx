import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';

import { must } from '@leo/core/assert';

import { INTEGRATIONS } from '@/data/integrationsFixture';
import { detailOf, fixtureStore, jobOf, TEMPLATE } from '@/data/leoFixture';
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
const jobsLink = () => screen.getByRole('link', { name: 'Jobs' });

beforeEach(() => {
  history.replaceState(null, '', '/');
});

it('opens on the jobs and marks it in the menu', () => {
  open();
  expect(heading()).toBe('Jobs');
  expect(screen.getByRole('navigation', { name: 'Main' }).contains(jobsLink())).toBe(true);
  expect(jobsLink().getAttribute('aria-current')).toBe('page');
  expect(document.title).toBe('Jobs · Leo');
  expect(document.activeElement).toBe(document.body);
});

it('opens a job at its address', () => {
  history.replaceState(null, '', '/jobs/14');
  open({ details: { '14': detailOf() } });
  expect(heading()).toBe('CSV export');
});

it('opens the integrations from the menu, which counts nothing there', () => {
  open({ jobs: [jobOf({ waitingOn: { kind: 'question', ask: 'All rows?' } })] });
  const link = screen.getByRole('link', { name: 'Integrations' });
  fireEvent.click(link);
  expect(heading()).toBe('Integrations');
  expect(link.getAttribute('aria-current')).toBe('page');
});

it.each(['navigation', 'main'])('opens the form of a new job from the %s', (role) => {
  open({ templates: [TEMPLATE], integrations: INTEGRATIONS });
  const [place] = screen.getAllByRole(role);
  fireEvent.click(within(must(place, `No ${role}`)).getByRole('link', { name: 'New job' }));
  expect(location.pathname).toBe('/new');
  expect(heading()).toBe('New job');
  screen.getByRole('textbox', { name: 'Linear ticket' });
});

it('says when there is no page at the address', () => {
  history.replaceState(null, '', '/nope');
  open();
  expect(heading()).toBe('Page not found');
  expect(jobsLink().hasAttribute('aria-current')).toBe(false);
});

it('follows links without a page load, and the back button', async () => {
  history.replaceState(null, '', '/nope');
  open();
  fireEvent.click(jobsLink());
  expect(location.pathname).toBe('/');
  expect(heading()).toBe('Jobs');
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
  screen.getByRole('link', { name: /^Jobs ?2 waiting for you$/ });
});

it('leads back from a job to the view it was opened from', () => {
  open({ details: { '14': detailOf() } });
  const openFrom = (address: string) => {
    act(() => {
      navigate(address);
    });
    act(() => {
      navigate('/jobs/14');
    });
    const [back] = within(screen.getByRole('main')).getAllByRole('link');
    return [back?.ariaLabel, back?.getAttribute('href')];
  };
  expect(openFrom('/?view=finished&group=status')).toEqual([
    'Jobs',
    '/?view=finished&group=status',
  ]);
  expect(openFrom('/')).toEqual(['Jobs', '/']);
  expect(openFrom('/nope')).toEqual(['Jobs', '/']);
});

it('takes another view of the jobs for the same screen', () => {
  open();
  act(() => {
    navigate('/?view=finished');
  });
  expect(document.activeElement).toBe(document.body);
});
