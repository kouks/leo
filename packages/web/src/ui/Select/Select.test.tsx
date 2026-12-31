import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Select, type SelectProps } from './Select';

const OPTIONS = [
  { id: 'opus', label: 'Opus' },
  { id: 'sonnet', label: 'Sonnet' },
];

const show = (props: Partial<SelectProps> = {}) => {
  const handleChange = vi.fn();
  render(
    <Select label="Model" options={OPTIONS} value="opus" onChange={handleChange} {...props} />,
  );
  return handleChange;
};
const press = (key: string) => {
  const target = document.activeElement ?? document.body;
  fireEvent.keyDown(target, { key });
  fireEvent.keyUp(target, { key });
};
const open = (name: string) => {
  screen.getByRole('button', { name }).focus();
  press('ArrowDown');
};

describe('Select', () => {
  it('is named by its label and says what is chosen', () => {
    show();
    expect(screen.getByRole('button', { name: 'Opus Model' }).textContent).toBe('Opus');
  });

  it('opens on the chosen option, moves with the arrow keys and picks with Enter', () => {
    const handleChange = show();
    open('Opus Model');
    expect(document.activeElement).toBe(
      screen.getByRole('option', { name: 'Opus', selected: true }),
    );
    press('ArrowDown');
    press('Enter');
    expect(handleChange.mock.calls).toEqual([['sonnet']]);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('closes with Escape and changes nothing', () => {
    const handleChange = show();
    open('Opus Model');
    press('Escape');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('shows its placeholder while nothing is chosen', () => {
    show({ value: null, placeholder: 'Choose a model' });
    expect(screen.getByRole('button', { name: 'Choose a model Model' })).toBeTruthy();
  });

  it('is described by its error', () => {
    show({ value: null, errorMessage: 'Choose one to go on' });
    const id = screen.getByRole('button').getAttribute('aria-describedby') ?? '';
    expect(id.split(' ').map((part) => document.getElementById(part)?.textContent)).toContain(
      'Choose one to go on',
    );
  });

  it('says why it is disabled', () => {
    show({ disabledReason: 'The job has started' });
    expect(screen.getByRole<HTMLButtonElement>('button').disabled).toBe(true);
    expect(screen.getByText('The job has started')).toBeTruthy();
  });
});
