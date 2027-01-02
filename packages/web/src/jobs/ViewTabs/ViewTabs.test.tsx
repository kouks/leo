import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { ViewTabs } from './ViewTabs';

const open = (current: string) => {
  const handlers = { onCreate: vi.fn(), onRename: vi.fn(), onDelete: vi.fn() };
  render(
    <ViewTabs
      builtIn={[
        { id: 'active', name: 'Active', href: '/', count: 6 },
        { id: 'all', name: 'All', href: '/?view=all' },
      ]}
      saved={[
        { id: '1', name: 'acme/web', href: '/?view=1' },
        { id: '2', name: 'Sent back', href: '/?view=2', count: 5 },
      ]}
      current={current}
      {...handlers}
    />,
  );
  return handlers;
};
const choose = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'View options' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
};

it('links to every view, and says which one is on screen', () => {
  open('2');
  const links = within(screen.getByRole('navigation', { name: 'Views' })).getAllByRole('link');
  expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
    ['Active 6', '/'],
    ['All', '/?view=all'],
    ['acme/web', '/?view=1'],
    ['Sent back 5', '/?view=2'],
  ]);
  const current = links.filter((link) => link.getAttribute('aria-current') === 'page');
  expect(current.map(({ textContent }) => textContent)).toEqual(['Sent back 5']);
});

it("leaves Leo's own views as they are", () => {
  open('active');
  expect(screen.queryByRole('button', { name: 'View options' })).toBeNull();
});

it('renames the view on screen', () => {
  const { onRename } = open('2');
  choose('Rename');
  const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' });
  expect(name.value).toBe('Sent back');
  fireEvent.change(name, { target: { value: 'Second round' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onRename).toHaveBeenCalledExactlyOnceWith('Second round');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('deletes it only after asking', () => {
  const { onDelete } = open('2');
  choose('Delete');
  fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(onDelete).not.toHaveBeenCalled();
  choose('Delete');
  fireEvent.click(screen.getByRole('button', { name: 'Delete view' }));
  expect(onDelete).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('makes a new view', () => {
  const { onCreate } = open('active');
  fireEvent.click(screen.getByRole('button', { name: 'New view' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Mine' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onCreate).toHaveBeenCalledExactlyOnceWith('Mine');
});
