import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { must } from '@leo/core/assert';

import { ticketOf } from '@/data/leoFixture';

import type { ListedJob } from '../listedJob';
import { JobList } from './JobList';

const JOB: ListedJob = {
  id: '14',
  name: 'CSV export',
  status: 'waiting',
  statusLabel: 'Question',
  source: ticketOf('LIN-482'),
  template: { title: 'Implement a feature', href: '/templates/implement-feature' },
  step: { name: 'Spec', place: 1, of: 8 },
  rounds: '2 of 3',
  usage: '184k tokens',
  started: '12:31',
  changed: '2 min',
  href: '/jobs/14',
};
const COLUMNS = ['source', 'template', 'step', 'rounds', 'usage', 'started', 'changed'] as const;

const heads = () => screen.getAllByRole('columnheader').map(({ textContent }) => textContent);
const cells = () =>
  within(must(screen.getAllByRole('row')[1], 'No row'))
    .getAllByRole('cell')
    .map(({ textContent }) => textContent);

it('shows what it is told to show of a job', () => {
  render(<JobList columns={COLUMNS} jobs={[JOB]} />);
  screen.getByRole('table', { name: 'Jobs' });
  expect(heads()).toEqual([
    'Job',
    'Source',
    'Template',
    'Step',
    'Rounds',
    'Usage',
    'Started',
    'Changed',
  ]);
  expect(cells()).toEqual([
    'LIN-482',
    'Implement a feature',
    'Spec · Question, step 1 of 8',
    '2 of 3',
    '184k tokens',
    '12:31',
    '2 min',
  ]);
});

it('leaves columns out', () => {
  render(<JobList columns={['step']} jobs={[JOB]} />);
  expect(heads()).toEqual(['Job', 'Step']);
  expect(cells()).toHaveLength(1);
});

it('leads to the job, its source and its template', () => {
  render(<JobList columns={COLUMNS} jobs={[JOB]} />);
  const links = screen.getAllByRole('link');
  expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
    ['14 CSV export', '/jobs/14'],
    ['LIN-482', 'https://linear.app/acme/issue/LIN-482'],
    ['Implement a feature', '/templates/implement-feature'],
  ]);
});

it('is named after its group, with its count', () => {
  render(<JobList group={{ title: 'Working', count: 5 }} columns={['changed']} jobs={[JOB]} />);
  within(screen.getByRole('table', { name: 'Working' })).getByRole('columnheader', {
    name: 'Working 5',
  });
  expect(screen.queryByRole('columnheader', { name: 'Job' })).toBeNull();
});

it('names a status in words unless the job works, and is fine without a step', () => {
  render(
    <JobList
      columns={['step']}
      jobs={[
        { ...JOB, id: '1', status: 'running', statusLabel: 'Working' },
        { ...JOB, id: '2', status: 'failed', statusLabel: 'Failed' },
        { ...JOB, id: '3', status: 'running', statusLabel: 'Working', step: null },
      ]}
    />,
  );
  expect(screen.getAllByRole('cell').map(({ textContent }) => textContent)).toEqual([
    'Spec, step 1 of 8',
    'Spec · Failed, step 1 of 8',
    'Working',
  ]);
});

it('offers the jobs that it does not show', () => {
  const handleMore = vi.fn();
  render(<JobList columns={COLUMNS} jobs={[JOB]} more={{ count: 17, onPress: handleMore }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Show 17 more' }));
  expect(handleMore).toHaveBeenCalledOnce();
});
