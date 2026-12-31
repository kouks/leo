import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { StepRail } from './StepRail';

it('says how far the job has come, and marks its step', () => {
  render(
    <StepRail
      steps={[
        { key: 'spec', name: 'Spec' },
        { key: 'build', name: 'Build' },
        { key: 'checks', name: 'Checks' },
      ]}
      job={{ status: 'waiting', currentStep: 'build' }}
    />,
  );
  const stops = screen.getAllByRole('listitem');
  expect(stops.map(({ textContent }) => textContent)).toEqual([
    'Spec, done',
    'Build, waiting for you',
    'Checks',
  ]);
  expect(stops.map((stop) => stop.getAttribute('aria-current'))).toEqual([null, 'step', null]);
});
