import { act, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { fixtureStore, jobOf, messageOf, TEMPLATE } from '@/data/leoFixture';
import { stubLeo } from '@/data/leoServerFixture';
import type { LeoState } from '@/data/leoState';
import { createLeoStore, type LeoStore } from '@/data/leoStore';
import { LeoContext } from '@/data/useLeo';

import { Dashboard } from './Dashboard';

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-01-05T12:40:00.000Z') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const inLeo = (store: LeoStore, children: ReactNode) =>
  render(<LeoContext value={store}>{children}</LeoContext>);
const open = (state: Partial<LeoState>) =>
  inLeo(fixtureStore({ templates: [TEMPLATE], ...state }), <Dashboard />);

const needsYou = () => within(screen.getByRole('region', { name: 'Needs you' }));
const asks = () => needsYou().queryAllByRole('link');
const rows = () => screen.getAllByRole('rowheader').map(({ textContent }) => textContent);

const QUESTION = jobOf({
  status: 'waiting',
  currentStep: 'spec',
  waitingOn: { kind: 'question', ask: 'Include archived rows?' },
  seq: 30,
});
const REVIEW = jobOf({
  id: '11',
  name: 'Dark mode',
  status: 'waiting',
  currentStep: 'your_review',
  waitingOn: { kind: 'review', ask: 'Approve this change?' },
  updatedAt: '2026-01-05T11:10:00.000Z',
  seq: 20,
});

it('lists what waits for the owner, oldest first', () => {
  open({ jobs: [QUESTION, jobOf({ id: '12' }), REVIEW] });
  expect(asks().map(({ textContent }) => textContent)).toEqual([
    'ReviewApprove this change?Dark mode · Your review1 h',
    'QuestionInclude archived rows?CSV export · Spec2 min',
  ]);
  expect(asks()[0]?.getAttribute('href')).toBe('/jobs/11');
  expect(needsYou().queryByText('Nothing is waiting on you.')).toBeNull();
});

it('leads to the template of each table', () => {
  open({ jobs: [] });
  const template = screen.getByRole('link', { name: 'Implement a feature' });
  expect(template.getAttribute('href')).toBe('/templates/implement-feature');
});

it('says so when nothing waits', () => {
  open({ jobs: [jobOf()] });
  needsYou().getByText('Nothing is waiting on you.');
  expect(asks()).toEqual([]);
});

it('has a table for each template, even one without jobs', () => {
  const other = { ...TEMPLATE, name: 'plan', title: 'Plan a project' };
  open({ templates: [TEMPLATE, other], jobs: [jobOf(), QUESTION] });
  const [features, plans] = screen.getAllByRole('table').map((table) => within(table));
  features?.getByRole('columnheader', { name: 'Implement a feature' });
  expect(features?.getAllByRole('rowheader')).toHaveLength(2);
  plans?.getByRole('columnheader', { name: 'Plan a project' });
  plans?.getByRole('columnheader', { name: 'Watch CI' });
  expect(plans?.queryAllByRole('rowheader')).toEqual([]);
});

it('says in words where a job is, and links to it', () => {
  open({ jobs: [QUESTION, jobOf({ id: '12', name: 'Rate limit' })] });
  expect(rows()).toEqual(['14 CSV export, Spec, Question', '12 Rate limit, Build, Working']);
  const link = screen.getByRole('link', { name: /Rate limit ?, Build, Working$/ });
  expect(link.getAttribute('href')).toBe('/jobs/12');
});

it('shows neither rows nor an empty state before Leo has answered', () => {
  open({ templates: null, jobs: null });
  screen.getByRole('heading', { name: 'Dashboard' });
  expect(screen.queryByText('Needs you')).toBeNull();
});

it('keeps its times current', () => {
  open({ jobs: [jobOf()] });
  screen.getByRole('cell', { name: '2 min' });
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  screen.getByRole('cell', { name: '3 min' });
});

it('follows the stream: a job moves, waits and is gone once it is finished', async () => {
  const leo = stubLeo({ '/api/templates': [TEMPLATE], '/api/jobs': [jobOf()] });
  const store = createLeoStore();
  inLeo(store, <Dashboard />);
  const disconnect = store.connect();
  await act(async () => {
    leo.open();
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(rows()).toEqual(['14 CSV export, Build, Working']);

  const send = (message: ReturnType<typeof messageOf>) => {
    act(() => {
      leo.send(message);
    });
  };
  send(messageOf({ currentStep: 'checks', seq: 20 }));
  expect(rows()).toEqual(['14 CSV export, Checks, Working']);
  send(messageOf({ ...REVIEW, id: '14', seq: 21 }));
  expect(asks()).toHaveLength(1);
  send(messageOf({ status: 'done', seq: 22 }));
  expect(asks()).toEqual([]);
  expect(screen.queryAllByRole('rowheader')).toEqual([]);
  disconnect();
});
