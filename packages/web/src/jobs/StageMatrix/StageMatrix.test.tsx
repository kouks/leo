import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { ticketOf } from '@/data/leoFixture';

import { StageMatrix } from './StageMatrix';

const STEPS = [
  { key: 'spec', name: 'Spec' },
  { key: 'build', name: 'Build' },
];

const JOB = {
  id: 'a',
  number: 14,
  name: 'CSV export',
  source: ticketOf('LIN-482'),
  updated: '2 min',
  href: '#jobs/a',
};
const TEMPLATE = {
  title: 'Implement a feature',
  href: '/templates/implement-feature',
  count: 2,
};

it('has a column per step, and a row per job that says where the job is', () => {
  render(
    <StageMatrix
      {...TEMPLATE}
      steps={STEPS}
      jobs={[
        { ...JOB, status: 'waiting', currentStep: 'spec', statusLabel: 'Question' },
        {
          ...JOB,
          id: 'b',
          source: null,
          status: 'running',
          currentStep: null,
          statusLabel: 'Working',
        },
      ]}
    />,
  );
  const columns = screen.getAllByRole('columnheader').map(({ textContent }) => textContent);
  expect(columns).toEqual(['Implement a feature 2', 'Spec', 'Build']);
  const links = screen.getAllByRole('link');
  expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
    ['Implement a feature', '/templates/implement-feature'],
    ['14 CSV export, Spec, Question', '#jobs/a'],
    ['LIN-482', 'https://linear.app/acme/issue/LIN-482'],
    ['14 CSV export, Working', '#jobs/a'],
  ]);
});

it('opens the job from its link', () => {
  const handleClick = vi.fn((event: Event) => {
    event.preventDefault();
  });
  render(
    <StageMatrix
      {...TEMPLATE}
      steps={STEPS}
      jobs={[{ ...JOB, status: 'running', currentStep: 'build', statusLabel: 'Working' }]}
    />,
  );
  const link = within(screen.getByRole('rowheader')).getByRole('link');
  expect(link.getAttribute('href')).toBe('#jobs/a');
  link.addEventListener('click', handleClick);
  fireEvent.click(link);
  expect(handleClick).toHaveBeenCalledOnce();
});

it('says how a job ended, and keeps quiet about one that goes on', () => {
  render(
    <StageMatrix
      {...TEMPLATE}
      steps={STEPS}
      jobs={[
        { ...JOB, status: 'running', currentStep: 'build', statusLabel: 'Working' },
        { ...JOB, id: 'b', status: 'failed', currentStep: 'build', statusLabel: 'Failed' },
      ]}
    />,
  );
  const ends = screen.getAllByRole('row').map((row) => row.lastElementChild?.textContent);
  expect(ends).toEqual(['', '2 min', 'Failed 2 min']);
  screen.getByRole('rowheader', { name: /CSV export ?, Build, Failed$/ });
});

it('counts its jobs, and offers those that it does not show', () => {
  const handleMore = vi.fn();
  render(
    <StageMatrix
      {...TEMPLATE}
      steps={STEPS}
      jobs={[]}
      count={17}
      more={{ count: 17, onPress: handleMore }}
    />,
  );
  within(screen.getByRole('table', { name: 'Implement a feature' })).getByRole('columnheader', {
    name: 'Implement a feature 17',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Show 17 more' }));
  expect(handleMore).toHaveBeenCalledOnce();
});
