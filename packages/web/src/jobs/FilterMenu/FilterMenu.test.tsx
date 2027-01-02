import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { must } from '@leo/core/assert';

import { filteredBy, QUICK } from '../choicesFixture';
import { FilterMenu } from './FilterMenu';

const open = (chosen: Readonly<Record<string, readonly string[]>> = {}) => {
  const handlers = { onQuick: vi.fn(), onChoose: vi.fn() };
  render(<FilterMenu quick={QUICK} properties={filteredBy(chosen)} {...handlers} />);
  const button = screen.getByRole('button', { name: 'Filter' });
  button.focus();
  fireEvent.click(button);
  return handlers;
};
const press = (key: string) => {
  const focused = must(document.activeElement, 'Nothing has the focus');
  fireEvent.keyDown(focused, { key });
  fireEvent.keyUp(focused, { key });
};
const rows = () => screen.getAllByRole('menuitem').map(({ textContent }) => textContent);
/** The row that the arrow keys are at. */
const at = () =>
  document.getElementById(document.activeElement?.getAttribute('aria-activedescendant') ?? '')
    ?.textContent;
const secondList = (name: string) => {
  fireEvent.click(screen.getByRole('menuitem', { name }));
  return screen.getAllByRole('menuitemcheckbox');
};

it('has the quick filters with their counts, then the properties', () => {
  open();
  expect(rows()).toEqual([
    'Needs you 4',
    'Sent back 3',
    'Failed or stopped 2',
    'Changed today 7',
    'Status',
    'Template',
    'Step',
    'Source',
    'Repository',
    'Rounds',
    'Started',
    'Usage',
  ]);
});

it('narrows down as the owner types', () => {
  open();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a filter' }), {
    target: { value: 'ROU' },
  });
  expect(rows()).toEqual(['Rounds']);
});

it('moves with the arrow keys, and gives the focus back on Escape', async () => {
  open();
  expect(at()).toBe('Needs you 4');
  press('ArrowDown');
  expect(at()).toBe('Sent back 3');
  press('Escape');
  expect(screen.queryByRole('menu')).toBeNull();
  const button = screen.getByRole('button', { name: 'Filter' });
  await waitFor(() => {
    expect(document.activeElement).toBe(button);
  });
});

it('picks a quick filter', () => {
  const { onQuick } = open();
  fireEvent.click(screen.getByRole('menuitem', { name: /^Sent back/ }));
  expect(onQuick).toHaveBeenCalledExactlyOnceWith('Sent back');
});

it('ticks the values of a property in a second list, and stays open', () => {
  const { onChoose } = open({ Status: ['Failed'] });
  const values = secondList('Status');
  expect(values.map((row) => [row.textContent, row.getAttribute('aria-checked')])).toEqual([
    ['Waiting for you 4', 'false'],
    ['Working 2', 'false'],
    ['Paused 0', 'false'],
    ['Failed 1', 'true'],
    ['Stopped 1', 'false'],
    ['Done 21', 'false'],
  ]);
  fireEvent.click(must(values[1], 'No second value'));
  expect(onChoose).toHaveBeenCalledExactlyOnceWith('Status', ['Working', 'Failed']);
  screen.getByRole('menu', { name: 'Status' });
});
