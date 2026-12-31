import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearToast, showToast, type ToastContent } from '../toasts';
import { Toaster } from './Toaster';

const status = () => screen.getByRole('status');

const show = (toast: ToastContent) => {
  act(() => {
    showToast(toast);
  });
};

/** Lets time pass in small steps, so React can act on one timer before the next is due. */
const wait = (ms: number) => {
  for (let left = ms; left > 0; left -= 100) {
    act(() => {
      vi.advanceTimersByTime(Math.min(left, 100));
    });
  }
};

/** How long a toast takes to leave. */
const EXIT = 160;

beforeEach(() => {
  vi.useFakeTimers();
  render(<Toaster />);
});

afterEach(() => {
  act(clearToast);
  vi.useRealTimers();
});

describe('Toaster', () => {
  it('is there before a toast is, and lets one go after 2.6 seconds', () => {
    expect(status().textContent).toBe('');
    show({ text: 'Saved' });
    wait(2599);
    expect(status().textContent).toBe('Saved');
    wait(1);
    wait(EXIT);
    expect(status().textContent).toBe('');
  });

  it('keeps a toast with an action for 5 seconds', () => {
    show({ text: 'Answered', action: { label: 'Undo', onPress: vi.fn() } });
    wait(4999);
    expect(status().textContent).toBe('AnsweredUndo');
    wait(1);
    wait(EXIT);
    expect(status().textContent).toBe('');
  });

  it('shows one at a time, each for its own time', () => {
    show({ text: 'Saved' });
    wait(2000);
    show({ text: 'Saved' });
    wait(2000);
    expect(status().textContent).toBe('Saved');
    wait(600);
    wait(EXIT);
    expect(status().textContent).toBe('');
  });

  it('acts once and leaves', () => {
    const handlePress = vi.fn();
    show({ text: 'Answered', action: { label: 'Undo', onPress: handlePress } });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(handlePress).toHaveBeenCalledOnce();
    wait(EXIT);
    expect(status().textContent).toBe('');
  });

  it('waits while its action has the focus or the pointer is on it', () => {
    show({ text: 'Answered', action: { label: 'Undo', onPress: vi.fn() } });
    const undo = screen.getByRole('button', { name: 'Undo' });
    act(() => {
      undo.focus();
    });
    wait(20_000);
    expect(status().textContent).toBe('AnsweredUndo');
    act(() => {
      undo.blur();
    });
    fireEvent.pointerEnter(status().firstElementChild ?? undo);
    wait(20_000);
    expect(status().textContent).toBe('AnsweredUndo');
    fireEvent.pointerLeave(status().firstElementChild ?? undo);
    wait(5000);
    wait(EXIT);
    expect(status().textContent).toBe('');
  });

  it('starts its time again with each press of Tab', () => {
    show({ text: 'Answered', action: { label: 'Undo', onPress: vi.fn() } });
    wait(4000);
    fireEvent.keyDown(document.body, { key: 'Tab' });
    wait(4000);
    expect(status().textContent).toBe('AnsweredUndo');
    wait(1000);
    wait(EXIT);
    expect(status().textContent).toBe('');
  });
});
