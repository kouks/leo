import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { InboxItem } from '@leo/core/ask';

import type { ApiError } from '@/data/api';
import { itemOf, PERMISSION, QUESTION } from '@/data/askFixture';
import { fixtureStore } from '@/data/leoFixture';
import { THEME_ASK, THEME_DIFF, THEME_WORK } from '@/data/themeFixture';
import { LeoContext } from '@/data/useLeo';
import { Toaster } from '@/ui/Toaster/Toaster';

import { TurnPanel } from './TurnPanel';

const send = vi.fn<(id: string, answer: unknown) => Promise<ApiError | null>>();

const view = (item: InboxItem | null) => (
  <LeoContext value={{ ...fixtureStore(), answer: send }}>
    <TurnPanel item={item} />
    <Toaster />
  </LeoContext>
);
const open = (item: InboxItem | null = itemOf()) => {
  const { rerender, unmount } = render(view(item));
  return {
    unmount,
    change: (next: InboxItem | null) => {
      rerender(view(next));
    },
  };
};

/** The panel, unless it is shut. */
const panel = () => {
  const region = screen.queryByRole('region', { name: 'Needs you' });
  return (region?.closest('[inert]') ?? null) === null ? region : null;
};
const question = () => screen.getByRole('heading', { level: 2 });
const press = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const toast = () => screen.getByRole('status').textContent;
/** Lets time pass in small steps, so React can act on one timer before the next is due. */
const wait = async (ms: number) => {
  for (let left = ms; left > 0; left -= 100) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(left, 100)));
  }
};

beforeEach(() => {
  vi.useFakeTimers();
  send.mockReset().mockResolvedValue(null);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('a question', () => {
  it('has the focus when the page opens with it', () => {
    open();
    expect(panel()).not.toBeNull();
    expect(question().textContent).toBe('Should the export include archived rows?');
    expect(document.activeElement).toBe(question());
  });

  it('leaves the focus alone when it comes later', () => {
    const { change } = open(null);
    expect(panel()).toBeNull();
    change(itemOf());
    expect(panel()).not.toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it('goes away when another tab answers it', () => {
    const { change } = open();
    change(null);
    expect(panel()).toBeNull();
    expect(toast()).toBe('');
  });

  it('makes way for the next one, with nothing typed yet', async () => {
    const { change } = open();
    const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Another answer' });
    fireEvent.change(field(), { target: { value: 'Only mine' } });
    press('Send');
    await wait(5200);
    change({ ...itemOf({ ...QUESTION, prompt: 'Which format?' }), id: '30' });
    expect(panel()).not.toBeNull();
    expect(question().textContent).toBe('Which format?');
    expect(field().value).toBe('');
  });
});

it('shows the work that the owner approves, above the answers', () => {
  const store = fixtureStore({ diff: { jobId: '14', changes: THEME_DIFF } });
  render(
    <LeoContext value={store}>
      <TurnPanel item={itemOf(THEME_ASK)} work={THEME_WORK} />
    </LeoContext>,
  );
  const names = screen.getAllByRole('term').map(({ textContent }) => textContent);
  expect(names).toEqual(['Spec', 'Changes', 'Checks']);
  const [spec, , checks] = screen.getAllByRole('definition');
  expect(spec?.textContent).toContain('a light, dark or system theme');
  expect(checks?.textContent).toBe('212 tests, lint and types passed');
  const isOpen = (name: RegExp) => screen.getByRole('button', { name }).ariaExpanded;
  expect([isOpen(/session.ts/), isOpen(/package.json/)]).toEqual(['true', 'false']);
  const approve = screen.getByRole('button', { name: 'Approve and open PR' });
  expect(checks?.compareDocumentPosition(approve)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

describe('an answer', () => {
  it('shuts the panel at once, and is sent when it cannot be taken back any more', async () => {
    open();
    press('Include archived');
    expect(panel()).toBeNull();
    expect(toast()).toBe('AnsweredUndo');
    await wait(4900);
    expect(send).not.toHaveBeenCalled();
    await wait(400);
    expect(send.mock.calls).toEqual([['20', { choice: 'all' }]]);
    expect(toast()).toBe('');
    // The stream may still be on its way.
    expect(panel()).toBeNull();
  });

  it('says what was done about a permission', () => {
    open(itemOf(PERMISSION));
    press('Always allow npm install');
    expect(toast()).toBe('Always allowedUndo');
  });

  it('can be taken back, and then everything is as it was', async () => {
    open();
    const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Another answer' });
    fireEvent.change(field(), { target: { value: 'Only mine' } });
    press('Send');
    expect(panel()).toBeNull();
    await wait(4000);
    press('Undo');
    expect(panel()).not.toBeNull();
    expect(field().value).toBe('Only mine');
    expect(document.activeElement).toBe(question());
    await wait(6000);
    expect(send).not.toHaveBeenCalled();
    expect(panel()).not.toBeNull();
  });

  it('can be another one right after an undo', async () => {
    open();
    press('Active rows only');
    press('Undo');
    press('Include archived');
    expect(send).not.toHaveBeenCalled();
    await wait(5300);
    expect(send.mock.calls).toEqual([['20', { choice: 'all' }]]);
  });

  it('is sent at once when the owner leaves the page', () => {
    const { unmount } = open();
    press('Include archived');
    unmount();
    expect(send.mock.calls).toEqual([['20', { choice: 'all' }]]);
  });

  it('is sent at once when the page is out of sight', () => {
    open();
    press('Include archived');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(send).toHaveBeenCalledOnce();
    expect(toast()).toBe('');
    vi.restoreAllMocks();
  });

  it('leaves the focus where the panel was', () => {
    open();
    const choice = screen.getByRole('button', { name: 'Include archived' });
    choice.focus();
    fireEvent.click(choice);
    // On what is around the panel, as the panel itself can have no focus any more.
    expect(document.activeElement).toBe(choice.closest('[inert]')?.parentElement);
  });

  it('comes back when Leo did not get it', async () => {
    send.mockResolvedValue('failed');
    open();
    press('Include archived');
    await wait(5300);
    expect(panel()).not.toBeNull();
    expect(toast()).toBe('Answer not sent');
  });

  it('is fine with another one that came first', async () => {
    send.mockResolvedValue('late');
    open();
    press('Include archived');
    await wait(5300);
    expect(panel()).toBeNull();
    expect(toast()).toBe('');
  });
});
