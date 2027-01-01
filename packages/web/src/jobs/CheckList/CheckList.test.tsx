import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { FAILED } from '@/data/changesFixture';

import { CheckList } from './CheckList';

const isOpen = () => screen.getByRole('button').getAttribute('aria-expanded') === 'true';

it('has a row per check, and opens the one that failed to its output', () => {
  render(<CheckList checks={FAILED} />);
  const rows = screen.getAllByRole('listitem').map(({ firstElementChild }) => firstElementChild);
  expect(rows[0]?.querySelector('button')?.textContent).toBe('Tests 1 of 212 failed');
  expect(rows[1]?.textContent).toBe('Lint Passed');
  expect(isOpen()).toBe(false);
  expect(screen.queryByRole('group')).toBeNull();

  fireEvent.click(screen.getByRole('button'));
  expect(isOpen()).toBe(true);
  expect(screen.getByRole('group').textContent).toContain('expected 200 to be 429');
});

it('can show what failed from the start', () => {
  render(<CheckList checks={FAILED} isOpen />);
  expect(isOpen()).toBe(true);
  expect(screen.getByRole('group').textContent).toContain('expected 200 to be 429');
});

it('has nothing to open when a check printed nothing', () => {
  render(<CheckList checks={[{ name: 'Lint', exitCode: 2, durationMs: 1, output: '' }]} />);
  expect(screen.getByRole('listitem').textContent).toBe('Lint Failed');
  expect(screen.queryByRole('button')).toBeNull();
});
