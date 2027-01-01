import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Pill } from './Pill';

const TICKET = { label: 'Dark mode settings', reference: 'LIN-455', integration: 'linear' };
const ADDRESS = 'https://linear.app/acme/issue/LIN-455';

it('opens a page outside Leo in a new tab, and says where that is', () => {
  render(<Pill {...TICKET} href={ADDRESS} />);
  const link = screen.getByRole('link', { name: 'Linear: LIN-455 Dark mode settings' });
  expect(link.getAttribute('href')).toBe(ADDRESS);
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toBe('noopener');
});

it('opens a page of Leo in the same tab', () => {
  render(<Pill label="Implement a feature" icon="templates" href="/templates/implement-feature" />);
  const link = screen.getByRole('link', { name: 'Implement a feature' });
  expect(link.getAttribute('href')).toBe('/templates/implement-feature');
  expect(link.hasAttribute('target')).toBe(false);
});

it('is plain text without an address', () => {
  render(<Pill {...TICKET} />);
  expect(screen.queryByRole('link')).toBeNull();
  screen.getByText('Dark mode settings');
});

it('shows the first letter of an integration it has no mark for', () => {
  render(<Pill label="Checkout page" integration="jira" href="https://jira.example.com/12" />);
  const link = screen.getByRole('link', { name: 'Jira: Checkout page' });
  expect(link.textContent).toBe('JJira: Checkout page');
});
