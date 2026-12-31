import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { StageMatrix } from './StageMatrix';

const STEPS = [
  { key: 'spec', name: 'Spec' },
  { key: 'build', name: 'Build' },
];

const JOB = {
  id: 'a',
  number: 14,
  name: 'CSV export',
  source: 'LIN-482',
  updated: '2 min',
  href: '#jobs/a',
};

it('has a column per step and one link per job, which says where the job is', () => {
  render(
    <StageMatrix
      title="Implement a feature"
      steps={STEPS}
      jobs={[
        { ...JOB, status: 'waiting', currentStep: 'spec', statusLabel: 'Question' },
        { ...JOB, id: 'b', status: 'running', currentStep: null, statusLabel: 'Working' },
      ]}
    />,
  );
  const columns = screen.getAllByRole('columnheader').map(({ textContent }) => textContent);
  expect(columns).toEqual(['Implement a feature', 'Spec', 'Build']);
  expect(screen.getAllByRole('link').map(({ textContent }) => textContent)).toEqual([
    '14 CSV export, Spec, Question',
    '14 CSV export, Working',
  ]);
});

it('opens the job from its link', () => {
  const handleClick = vi.fn((event: Event) => {
    event.preventDefault();
  });
  render(
    <StageMatrix
      title="Implement a feature"
      steps={STEPS}
      jobs={[{ ...JOB, status: 'running', currentStep: 'build', statusLabel: 'Working' }]}
    />,
  );
  const link = within(screen.getByRole('table')).getByRole('link');
  expect(link.getAttribute('href')).toBe('#jobs/a');
  link.addEventListener('click', handleClick);
  fireEvent.click(link);
  expect(handleClick).toHaveBeenCalledOnce();
});
