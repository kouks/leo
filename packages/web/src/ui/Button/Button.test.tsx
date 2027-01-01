import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button';

const button = (name: string) => screen.getByRole('button', { name });

describe('Button', () => {
  it('acts when it is pressed', () => {
    const handlePress = vi.fn();
    render(<Button onPress={handlePress}>Approve</Button>);
    fireEvent.click(button('Approve'));
    expect(handlePress).toHaveBeenCalledOnce();
  });

  it('is named by its label when it is only an icon', () => {
    render(<Button icon="plus" label="New job" />);
    expect(button('New job').textContent).toBe('');
  });

  it('submits its form', () => {
    const handleSubmit = vi.fn((event: { preventDefault: () => void }) => {
      event.preventDefault();
    });
    render(
      <form onSubmit={handleSubmit}>
        <Button type="submit">Send</Button>
      </form>,
    );
    fireEvent.click(button('Send'));
    expect(handleSubmit).toHaveBeenCalledOnce();
  });

  it('does nothing while disabled, and says why once focused', async () => {
    const handlePress = vi.fn();
    const handleSubmit = vi.fn();
    render(
      <form onSubmit={handleSubmit}>
        <Button type="submit" onPress={handlePress} disabledReason="Write a note first">
          Send back
        </Button>
      </form>,
    );
    fireEvent.click(button('Send back'));
    expect(handlePress).not.toHaveBeenCalled();
    expect(handleSubmit).not.toHaveBeenCalled();
    expect(button('Send back').getAttribute('aria-disabled')).toBe('true');

    fireEvent.keyDown(document.body, { key: 'Tab' });
    button('Send back').focus();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.textContent).toBe('Write a note first');
    expect(button('Send back').getAttribute('aria-describedby')).toBe(tooltip.id);
  });

  it('keeps the focus when it is turned off and on', () => {
    const { rerender } = render(<Button>Interrupt</Button>);
    const element = button('Interrupt');
    element.focus();
    rerender(<Button disabledReason="The job is paused">Interrupt</Button>);
    expect(document.activeElement).toBe(element);
    expect(element.ariaDisabled).toBe('true');
    rerender(<Button>Interrupt</Button>);
    expect(document.activeElement).toBe(element);
    expect(element.ariaDisabled).toBeNull();
  });
});
