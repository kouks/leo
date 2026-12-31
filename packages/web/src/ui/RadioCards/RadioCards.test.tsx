import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RadioCards, type RadioCardsProps } from './RadioCards';

const OPTIONS = [
  { id: 'feature', label: 'Implement a feature' },
  { id: 'bug', label: 'Fix a bug' },
  { id: 'project', label: 'Plan a project' },
];

const show = (props: Partial<RadioCardsProps> = {}) => {
  const handleChange = vi.fn();
  render(
    <RadioCards
      label="Template"
      options={OPTIONS}
      value="feature"
      onChange={handleChange}
      {...props}
    />,
  );
  return handleChange;
};
const card = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });

describe('RadioCards', () => {
  it('is a named group with one card chosen', () => {
    show({ isLabelHidden: true });
    expect(screen.getByRole('radiogroup', { name: 'Template' })).toBeTruthy();
    expect(OPTIONS.map(({ label }) => card(label).checked)).toEqual([true, false, false]);
  });

  it('chooses the card that is pressed', () => {
    const handleChange = show();
    fireEvent.click(screen.getByText('Fix a bug'));
    expect(handleChange.mock.calls).toEqual([['bug']]);
  });

  it.each([
    ['ArrowRight', 'bug'],
    ['ArrowLeft', 'project'],
  ])('moves with %s', (key, id) => {
    const handleChange = show();
    card('Implement a feature').focus();
    fireEvent.keyDown(card('Implement a feature'), { key });
    expect(handleChange.mock.calls).toEqual([[id]]);
  });

  it('says why it is disabled', () => {
    show({ disabledReason: 'The job has started' });
    expect(card('Fix a bug').disabled).toBe(true);
    expect(screen.getByText('The job has started')).toBeTruthy();
  });
});
