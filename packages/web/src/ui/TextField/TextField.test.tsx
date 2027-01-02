import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TextField } from './TextField';

const noop = () => undefined;
const input = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Linear ticket' });

/** The texts the input points at with `aria-describedby`. */
const describedBy = () =>
  (input().getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
    .filter(Boolean);

describe('TextField', () => {
  it('passes on what is typed', () => {
    const handleChange = vi.fn();
    render(<TextField label="Linear ticket" value="" onChange={handleChange} />);
    fireEvent.change(input(), { target: { value: 'LIN-4' } });
    expect(handleChange).toHaveBeenCalledWith('LIN-4');
  });

  it('keeps its name when the label is hidden', () => {
    render(<TextField label="Linear ticket" isLabelHidden value="" onChange={noop} />);
    expect(input()).toBeTruthy();
  });

  it('is marked as wrong and described by its message', () => {
    render(
      <TextField label="Linear ticket" value="x" onChange={noop} errorMessage="No such ticket" />,
    );
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(describedBy()).toEqual(['No such ticket']);
  });

  it('is described by a note that comes later', () => {
    const field = (note: { readonly description?: string }) => (
      <TextField label="Linear ticket" value="x" onChange={noop} {...note} />
    );
    const { rerender } = render(field({}));
    expect(describedBy()).toEqual([]);
    rerender(field({ description: 'CSV export' }));
    expect(describedBy()).toEqual(['CSV export']);
  });

  it('says why it is disabled, in place of its description', () => {
    render(
      <TextField
        label="Linear ticket"
        value="x"
        onChange={noop}
        description="CSV export"
        disabledReason="The job has started"
      />,
    );
    expect(input().disabled).toBe(true);
    expect(describedBy()).toEqual(['The job has started']);
  });
});
