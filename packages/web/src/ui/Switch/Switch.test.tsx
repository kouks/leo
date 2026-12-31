import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Switch } from './Switch';

const noop = () => undefined;
const control = (name: string) => screen.getByRole<HTMLInputElement>('switch', { name });

describe('Switch', () => {
  it('is a switch that says whether it is on, and turns the other way when pressed', () => {
    const handleChange = vi.fn();
    render(<Switch label="Draft PR" isSelected onChange={handleChange} />);
    expect(control('Draft PR').checked).toBe(true);
    fireEvent.click(control('Draft PR'));
    expect(handleChange.mock.calls).toEqual([[false]]);
  });

  it('keeps its name when the label is hidden', () => {
    render(<Switch label="Linear" isLabelHidden isSelected onChange={noop} />);
    expect(control('Linear')).toBeTruthy();
  });

  it('is described by the reason it is disabled', () => {
    render(
      <Switch label="Draft PR" isSelected onChange={noop} disabledReason="The job has started" />,
    );
    expect(control('Draft PR').disabled).toBe(true);
    const id = control('Draft PR').getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(id)?.textContent).toBe('The job has started');
  });
});
