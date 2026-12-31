import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { TextArea } from './TextArea';

it('is a labelled text area that passes on what is typed', () => {
  const handleChange = vi.fn();
  render(<TextArea label="Notes" value="" onChange={handleChange} errorMessage="Write a note" />);
  const area = screen.getByRole('textbox', { name: 'Notes' });
  expect(area.tagName).toBe('TEXTAREA');
  expect(area.getAttribute('aria-invalid')).toBe('true');
  fireEvent.change(area, { target: { value: 'Use tabs' } });
  expect(handleChange).toHaveBeenCalledWith('Use tabs');
});
