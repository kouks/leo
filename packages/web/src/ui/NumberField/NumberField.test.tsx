import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { NumberField } from './NumberField';

const Rounds = ({ onChange }: { readonly onChange: (value: number) => void }) => {
  const [value, setValue] = useState(3);
  const handleChange = (next: number) => {
    setValue(next);
    onChange(next);
  };
  return (
    <NumberField
      label="Max rounds"
      value={value}
      minValue={1}
      maxValue={10}
      onChange={handleChange}
    />
  );
};

const input = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Max rounds' });
const show = () => {
  const handleChange = vi.fn();
  render(<Rounds onChange={handleChange} />);
  input().focus();
  return handleChange;
};
const type = (value: string) => {
  fireEvent.change(input(), { target: { value } });
  fireEvent.blur(input());
};

describe('NumberField', () => {
  it.each([
    ['5', 5],
    ['99', 10],
    ['0', 1],
  ])('takes %s as %i', (typed, value) => {
    const handleChange = show();
    type(typed);
    expect(handleChange.mock.calls).toEqual([[value]]);
    expect(input().value).toBe(String(value));
  });

  it('goes back to its number when emptied', () => {
    const handleChange = show();
    type('');
    expect(handleChange).not.toHaveBeenCalled();
    expect(input().value).toBe('3');
  });

  it('changes by one with the arrow keys', () => {
    const handleChange = show();
    fireEvent.keyDown(input(), { key: 'ArrowUp' });
    expect(handleChange.mock.calls).toEqual([[4]]);
  });
});
