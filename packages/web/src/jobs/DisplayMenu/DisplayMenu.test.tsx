import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { DisplayMenu } from './DisplayMenu';

const open = () => {
  const handlers = { onSetting: vi.fn(), onWaitingOnTop: vi.fn(), onColumns: vi.fn() };
  render(
    <DisplayMenu
      settings={[
        {
          id: 'group',
          label: 'Group by',
          options: [
            { id: 'template', label: 'Template' },
            { id: 'status', label: 'Status' },
          ],
          value: 'template',
        },
      ]}
      isWaitingOnTop
      columns={[
        { id: 'source', label: 'Source' },
        { id: 'step', label: 'Step' },
        { id: 'usage', label: 'Usage' },
      ]}
      shownColumns={['step']}
      {...handlers}
    />,
  );
  const button = screen.getByRole('button', { name: 'Display' });
  button.focus();
  fireEvent.click(button);
  return handlers;
};

it('changes what the jobs are grouped by', () => {
  const { onSetting } = open();
  fireEvent.click(screen.getByRole('button', { name: 'Template Group by' }));
  fireEvent.click(screen.getByRole('option', { name: 'Status' }));
  expect(onSetting).toHaveBeenCalledExactlyOnceWith('group', 'status');
});

it('puts what needs the owner on top, or not', () => {
  const { onWaitingOnTop } = open();
  const onTop = screen.getByRole<HTMLInputElement>('switch', { name: 'Needs you on top' });
  expect(onTop.checked).toBe(true);
  fireEvent.click(onTop);
  expect(onWaitingOnTop).toHaveBeenCalledExactlyOnceWith(false);
});

it('shows and hides columns, and keeps their order', () => {
  const { onColumns } = open();
  const pressed = ['Source', 'Step', 'Usage'].map((name) =>
    screen.getByRole('button', { name }).getAttribute('aria-pressed'),
  );
  expect(pressed).toEqual(['false', 'true', 'false']);
  fireEvent.click(screen.getByRole('button', { name: 'Source' }));
  expect(onColumns).toHaveBeenLastCalledWith(['source', 'step']);
  fireEvent.click(screen.getByRole('button', { name: 'Step' }));
  expect(onColumns).toHaveBeenLastCalledWith([]);
});

it('closes on Escape, and gives the focus back', async () => {
  open();
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Display' }), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  const button = screen.getByRole('button', { name: 'Display' });
  await waitFor(() => {
    expect(document.activeElement).toBe(button);
  });
});
