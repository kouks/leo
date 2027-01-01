import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { FinishedJobs } from '@leo/core/api';
import { must } from '@leo/core/assert';

import { fixtureStore, jobOf } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { History } from './History';

const open = (finished: FinishedJobs | null) => {
  const store = { ...fixtureStore({ finished }), openHistory: vi.fn(), loadOlder: vi.fn() };
  render(
    <LeoContext value={store}>
      <History />
    </LeoContext>,
  );
  return store;
};
const cells = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].map(({ textContent }) => textContent));

it('says how each job ended, in the order they come', () => {
  const old = '2020-01-03T12:00:00.000Z';
  open({
    jobs: [
      jobOf({ status: 'done', round: 2, updatedAt: old }),
      jobOf({ id: '7', name: 'Avatars', source: null, status: 'stopped', updatedAt: old }),
      jobOf({ id: '6', name: 'Invites', status: 'failed', updatedAt: old }),
    ],
    hasMore: false,
  });
  const at = expect.stringMatching(/^\d Jan, \d\d:00$/) as string;
  const template = 'Implement a feature';
  expect(cells()).toEqual([
    ['14 CSV export', 'LIN-482', template, 'Done', '2', at],
    ['7 Avatars', '', template, 'Stopped', '1', at],
    ['6 Invites', 'LIN-482', template, 'Failed', '1', at],
  ]);
  const links = within(must(screen.getAllByRole('row')[1], 'No row')).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/jobs/14',
    'https://linear.app/acme/issue/LIN-482',
    '/templates/implement-feature',
  ]);
  expect(screen.queryByRole('button')).toBeNull();
});

it('asks for the finished jobs, and is quiet until they are there', () => {
  const { openHistory } = open(null);
  expect(openHistory).toHaveBeenCalled();
  expect(screen.queryByText('No finished jobs yet.')).toBeNull();
});

it('says when there are none', () => {
  open({ jobs: [], hasMore: false });
  screen.getByText('No finished jobs yet.');
  expect(screen.queryByRole('table')).toBeNull();
});

it('loads more when there are more', () => {
  const { loadOlder } = open({ jobs: [jobOf({ status: 'done' })], hasMore: true });
  fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
  expect(loadOlder).toHaveBeenCalledOnce();
});
