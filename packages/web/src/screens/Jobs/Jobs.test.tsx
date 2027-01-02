import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { JobSummary } from '@leo/core/api';
import { must } from '@leo/core/assert';

import { App } from '@/App/App';
import { ACTIVE_JOBS, FINISHED_JOBS, minutesAgo, QUESTION, SENT_BACK } from '@/data/jobsFixture';
import { jobOf, messageOf, TEMPLATE } from '@/data/leoFixture';
import { type Answers, stubLeo } from '@/data/leoServerFixture';
import { createLeoStore } from '@/data/leoStore';
import { LeoContext } from '@/data/useLeo';

let close: () => void;
beforeEach(() => {
  // jsdom has no layout.
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  close();
  vi.unstubAllGlobals();
});

/** The app on a Leo that has these, at an address. */
const open = async (address: string, answers: Answers = {}) => {
  history.replaceState(null, '', address);
  const leo = stubLeo({
    '/api/templates': [TEMPLATE],
    '/api/jobs': ACTIVE_JOBS,
    '/api/jobs?finished=true': FINISHED_JOBS,
    '/api/views': [SENT_BACK],
    '/api/usage': null,
    ...answers,
  });
  const store = createLeoStore();
  render(
    <LeoContext value={store}>
      <App />
    </LeoContext>,
  );
  close = store.connect();
  act(leo.open);
  await screen.findByRole('navigation', { name: 'Views' });
  return leo;
};

const address = () => location.pathname + location.search;
const button = (name: string) => screen.getByRole('button', { name });
const tab = (name: string | RegExp) =>
  within(screen.getByRole('navigation', { name: 'Views' })).getByRole('link', { name });
const currentTab = () =>
  within(screen.getByRole('navigation', { name: 'Views' }))
    .getAllByRole('link')
    .find((link) => link.hasAttribute('aria-current'))?.textContent;
/** Each table with the jobs in it. */
const tables = () =>
  screen.queryAllByRole('table').map((table) => [
    within(table).getAllByRole('columnheader')[0]?.textContent,
    ...within(table)
      .getAllByRole('rowheader')
      .map(({ textContent }) => textContent),
  ]);
const asks = () =>
  within(screen.getByRole('region', { name: 'Needs you' }))
    .getAllByRole('link')
    .map(({ textContent }) => textContent);
/** Picks from a menu that the button opens. */
const pick = (name: string, item: string | RegExp) => {
  fireEvent.click(button(name));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
};
const nameIt = (name: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: name } });
  fireEvent.click(button('Save'));
};
const expectAddress = (expected: string) =>
  waitFor(() => {
    expect(address()).toBe(expected);
  });

describe('the views', () => {
  it('begin with what goes on, after what needs the owner, oldest first', async () => {
    await open('/');
    expect(currentTab()).toBe('Active 4');
    expect(asks()).toEqual([
      'ReviewApprove this change?Dark mode settings · Your review1 h',
      'QuestionInclude archived rows?CSV export · Spec2 min',
    ]);
    expect(tables()).toEqual([
      [
        'Implement a feature 4',
        '12 Login rate limit, Build, Working',
        '14 CSV export, Spec, Question',
        '11 Dark mode settings, Your review, Review',
        '8 Password reset, Build, Paused',
      ],
    ]);
    expect(tab('Needs you 2').getAttribute('href')).toBe('/?view=needs-you');
  });

  it('have a list of the finished jobs', async () => {
    await open('/');
    fireEvent.click(tab('Finished'));
    expect(address()).toBe('/?view=finished');
    expect(screen.queryByRole('region', { name: 'Needs you' })).toBeNull();
    expect(tables()).toEqual([['Job', '9 Avatar upload', '7 Email digest', '5 Team invites']]);
    const row = within(must(screen.getAllByRole('row')[1], 'No row'));
    expect(row.getAllByRole('cell').map(({ textContent }) => textContent)).toEqual([
      'LIN-438',
      'Implement a feature',
      'Watch CI · Done, step 8 of 8',
      '1 of 3',
      '3 h',
    ]);
    const links = row.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(links[0]).toBe('/jobs/9');
    expect(links[2]).toBe('/templates/implement-feature');
  });

  it('show the finished jobs of the last week among all', async () => {
    await open('/?view=all');
    expect(tables()).toEqual([
      [
        'Implement a feature 6',
        '12 Login rate limit, Build, Working',
        '14 CSV export, Spec, Question',
        '11 Dark mode settings, Your review, Review',
        '8 Password reset, Build, Paused',
        '9 Avatar upload, Watch CI, Done',
        '7 Email digest, Checks, Stopped',
      ],
    ]);
    expect(screen.queryByRole('region', { name: 'Needs you' })).toBeNull();
  });

  it('can be the owner’s own, which counts its jobs while it is open', async () => {
    await open('/');
    fireEvent.click(tab('Sent back'));
    expect(address()).toBe('/?view=1');
    expect(currentTab()).toBe('Sent back 1');
    expect(tables()).toEqual([['Implement a feature 1', '12 Login rate limit, Build, Working']]);
  });

  it('say so when they have no jobs', async () => {
    await open('/', { '/api/jobs': [], '/api/jobs?finished=true': [] });
    screen.getByText('No jobs in this view.');
    expect(tables()).toEqual([]);
  });

  it('are quiet until everything is there', async () => {
    const jobs = Promise.withResolvers<readonly JobSummary[]>();
    const opened = open('/', { '/api/jobs?finished=true': jobs.promise });
    await screen.findByRole('heading', { name: 'Jobs' });
    expect(screen.queryByText('No jobs in this view.')).toBeNull();
    jobs.resolve([]);
    await opened;
  });
});

describe('what the owner changes', () => {
  it('goes to the address, and Back takes it back', async () => {
    await open('/');
    pick('Filter', /^Sent back/);
    expect(address()).toBe('/?view=active&rounds=2');
    expect(screen.queryByRole('region', { name: 'Needs you' })).toBeNull();
    expect(tables()).toEqual([['Implement a feature 1', '12 Login rate limit, Build, Working']]);
    act(() => {
      history.back();
    });
    await expectAddress('/');
    await waitFor(() => {
      expect(tables()[0]).toHaveLength(5);
    });
  });

  it('can be what the jobs are grouped by, and what a list shows of them', async () => {
    await open('/?view=all');
    fireEvent.click(button('Display'));
    expect(screen.queryByRole('toolbar', { name: 'Columns' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Group by/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Status' }));
    await expectAddress('/?view=all&group=status');
    const columns = await screen.findByRole('toolbar', { name: 'Columns' });
    fireEvent.click(within(columns).getByRole('button', { name: 'Usage' }));
    fireEvent.click(within(columns).getByRole('button', { name: 'Template' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(tables()).toEqual([
      ['Waiting for you 2', '14 CSV export', '11 Dark mode settings'],
      ['Working 1', '12 Login rate limit'],
      ['Paused 1', '8 Password reset'],
      ['Stopped 1', '7 Email digest'],
      ['Done 1', '9 Avatar upload'],
    ]);
    const heads = within(must(screen.getAllByRole('table')[4], 'No table'));
    expect(heads.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      ...['Done 1', 'Source', 'Step', 'Rounds', 'Usage', 'Changed'],
    ]);
    heads.getByRole('cell', { name: '184k tokens' });
  });

  it('is gone with Reset', async () => {
    await open('/?view=finished&repository=acme/api');
    expect(tables()).toEqual([['Job', '9 Avatar upload']]);
    fireEvent.click(button('Reset'));
    expect(address()).toBe('/?view=finished');
    expect(tables()).toEqual([['Job', '9 Avatar upload', '7 Email digest', '5 Team invites']]);
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();
  });
});

describe('the owner’s own views', () => {
  const FAILED = { id: '7', name: 'Failed', query: 'status=failed&finished=all' };

  it('can be made of a changed view of Leo’s', async () => {
    const leo = await open('/?view=finished&status=failed', { 'POST /api/views': FAILED });
    fireEvent.click(button('Save view'));
    nameIt('Failed');
    await expectAddress('/?view=7');
    expect(leo.asked).toContain('POST /api/views');
    expect(currentTab()).toBe('Failed 1');
    expect(screen.queryByRole('button', { name: 'Save view' })).toBeNull();
  });

  it('can be changed, renamed and deleted', async () => {
    await open('/?view=1&repository=acme/web', {
      'PATCH /api/views/1': { ...SENT_BACK, query: 'rounds=2&repository=acme%2Fweb' },
      'DELETE /api/views/1': null,
    });
    const { length } = history;
    fireEvent.click(button('Save view'));
    await expectAddress('/?view=1');
    expect(history).toHaveLength(length);
    screen.getByRole('group', { name: 'Repository' });
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();

    pick('View options', 'Delete');
    fireEvent.click(button('Delete view'));
    await expectAddress('/');
    await waitFor(() => {
      expect(document.activeElement).toBe(tab('Active 4'));
    });
    expect(screen.queryByRole('link', { name: /Sent back/ })).toBeNull();
  });

  it('stay as they are when Leo does not save them', async () => {
    await open('/?view=1&step=build', {
      'PATCH /api/views/1': 500,
      'DELETE /api/views/1': 500,
      'POST /api/views': 500,
    });
    fireEvent.click(button('Save view'));
    await screen.findByText('The view was not saved.');
    button('Reset');
    pick('View options', 'Rename');
    nameIt('Again');
    await screen.findByText('The view was not renamed.');
    pick('View options', 'Delete');
    fireEvent.click(button('Delete view'));
    await screen.findByText('The view was not deleted.');
    fireEvent.click(button('New view'));
    nameIt('Mine');
    await screen.findByText('The view was not saved.');
    expect(address()).toBe('/?view=1&step=build');
    expect(currentTab()).toBe('Sent back 1');
  });
});

it('begins with ten finished jobs, and shows the rest when asked', async () => {
  const many = Array.from({ length: 13 }, (_, index) =>
    jobOf({ status: 'done', id: String(100 - index), name: `Job ${index}`, seq: 100 - index }),
  );
  const done = { id: '2', name: 'Done', query: 'status=done&group=none&finished=all' };
  await open('/?view=finished', { '/api/jobs?finished=true': many, '/api/views': [done] });
  expect(tables()[0]).toHaveLength(11);
  fireEvent.click(button('Show 3 more'));
  expect(tables()[0]).toHaveLength(14);
  expect(screen.queryByRole('button', { name: /^Show/ })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('link', { name: /^90 ?Job 10$/ }));
  fireEvent.click(tab('Done'));
  expect(tables()[0]).toHaveLength(11);
});

it('follows the stream: a job moves, and leaves for the finished ones', async () => {
  const leo = await open('/?view=all', { '/api/jobs': [QUESTION], '/api/jobs?finished=true': [] });
  const send = (change: Partial<JobSummary>) => {
    act(() => {
      leo.send(messageOf({ updatedAt: minutesAgo(0), ...change }));
    });
  };
  send({ currentStep: 'checks', seq: 31 });
  expect(tables()).toEqual([['Implement a feature 1', '14 CSV export, Checks, Working']]);
  send({ status: 'done', currentStep: 'watch_ci', seq: 32 });
  expect(tables()).toEqual([['Implement a feature 1', '14 CSV export, Watch CI, Done']]);
  fireEvent.click(tab('Active 0'));
  screen.getByText('No jobs in this view.');
});
