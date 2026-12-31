import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Tabs } from './Tabs';

const TABS = ['Activity', 'Spec', 'Diff'].map((label) => ({
  id: label.toLowerCase(),
  label,
  content: `The ${label}`,
}));

const selected = () => screen.getByRole('tab', { selected: true }).textContent;

it('opens the first one, in a panel that is named after it', () => {
  render(<Tabs label="Job" tabs={TABS} />);
  screen.getByRole('tablist', { name: 'Job' });
  expect(selected()).toBe('Activity');
  expect(screen.getByRole('tabpanel', { name: 'Activity' }).textContent).toBe('The Activity');
});

it('moves with the arrow keys and wraps around', () => {
  render(<Tabs label="Job" tabs={TABS} />);
  const press = (key: string) =>
    fireEvent.keyDown(document.activeElement ?? document.body, { key });
  screen.getByRole('tab', { name: 'Activity' }).focus();
  press('ArrowRight');
  expect(selected()).toBe('Spec');
  expect(screen.getByRole('tabpanel').textContent).toBe('The Spec');
  press('End');
  expect(selected()).toBe('Diff');
  press('ArrowRight');
  expect(selected()).toBe('Activity');
});
