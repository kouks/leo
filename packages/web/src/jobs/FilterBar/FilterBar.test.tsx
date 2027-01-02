import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { filteredBy, QUICK } from '../choicesFixture';
import { FilterBar, type FilterBarProps } from './FilterBar';

const handlers = () => ({
  onQuick: vi.fn(),
  onChoose: vi.fn<FilterBarProps['onChoose']>(),
  onReset: vi.fn(),
  onSave: vi.fn(),
  onCreate: vi.fn(),
});

/** Holds its filters, as a screen does. */
const Held = (props: FilterBarProps) => {
  const [properties, setProperties] = useState(props.properties);
  return (
    <FilterBar
      {...props}
      properties={properties}
      onChoose={(id, chosen) => {
        props.onChoose(id, chosen);
        setProperties(properties.map((each) => (each.id === id ? { ...each, chosen } : each)));
      }}
    />
  );
};

const open = (props: Partial<FilterBarProps> = {}) => {
  const calls = handlers();
  render(
    <Held
      quick={QUICK}
      properties={filteredBy({ Status: ['Working', 'Failed'], Rounds: ['2 or more'] })}
      isChanged={false}
      isBuiltIn
      display={{
        settings: [],
        onSetting: vi.fn(),
        isWaitingOnTop: false,
        onWaitingOnTop: vi.fn(),
        columns: [],
        shownColumns: [],
        onColumns: vi.fn(),
      }}
      {...calls}
      {...props}
    />,
  );
  return calls;
};
const chip = (name: string) => within(screen.getByRole('group', { name }));
const button = (name: string) => screen.getByRole('button', { name });
const expectFocus = (element: HTMLElement) =>
  waitFor(() => {
    expect(document.activeElement).toBe(element);
  });

it('has a chip per filter, with the values it lets through', () => {
  open();
  const chips = screen.getAllByRole('group').map(({ textContent }) => textContent);
  expect(chips).toEqual(['StatusWorking, Failed', 'Rounds2 or more']);
});

it('removes a filter, and leaves the focus nearby', () => {
  const { onChoose } = open();
  fireEvent.click(chip('Status').getByRole('button', { name: 'Remove filter' }));
  expect(onChoose).toHaveBeenCalledExactlyOnceWith('Status', []);
  expect(screen.queryByRole('group', { name: 'Status' })).toBeNull();
  expect(document.activeElement).toBe(button('Filter'));
});

it('changes a filter from its values, and drops it with the last one', async () => {
  const { onChoose } = open();
  const values = chip('Status').getByRole('button', { name: 'Working, Failed' });
  values.focus();
  fireEvent.click(values);
  await waitFor(() => {
    expect(screen.getByRole('menu').contains(document.activeElement)).toBe(true);
  });
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /^Working/ }));
  expect(onChoose).toHaveBeenLastCalledWith('Status', ['Failed']);
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /^Failed/ }));
  expect(onChoose).toHaveBeenLastCalledWith('Status', []);
  expect(screen.queryByRole('menu')).toBeNull();
  await expectFocus(button('Filter'));
});

it('offers to reset and save only what has changed', () => {
  open();
  expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Save view' })).toBeNull();
});

it("saves a view of the owner's as it is", () => {
  const { onSave, onReset } = open({ isChanged: true, isBuiltIn: false });
  fireEvent.click(button('Save view'));
  expect(onSave).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(button('Reset'));
  expect(onReset).toHaveBeenCalledOnce();
});

it("asks for a name when the view is Leo's", async () => {
  const { onSave, onCreate } = open({ isChanged: true });
  fireEvent.click(button('Save view'));
  const name = screen.getByRole('textbox', { name: 'Name' });
  await expectFocus(name);
  fireEvent.click(button('Save'));
  screen.getByText('Give the view a name');
  expect(onCreate).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: '  Sent back ' } });
  fireEvent.click(button('Save'));
  expect(onCreate).toHaveBeenCalledExactlyOnceWith('Sent back');
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).toBeNull();
  // Once the view is saved, its button goes.
  await expectFocus(button('Filter'));
});
