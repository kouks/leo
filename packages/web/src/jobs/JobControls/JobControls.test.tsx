import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CONTROLS } from '@/data/controlsFixture';
import { fixtureStore } from '@/data/leoFixture';
import type { LeoStore } from '@/data/leoStore';
import { LeoContext } from '@/data/useLeo';
import { Toaster } from '@/ui/Toaster/Toaster';
import { clearToast } from '@/ui/toasts';

import { JobControls } from './JobControls';

afterEach(() => {
  act(clearToast);
});

const open = (controls = CONTROLS.running, problem: string | null = null) => {
  const control = vi.fn<LeoStore['control']>(() => Promise.resolve(problem));
  const store = { ...fixtureStore(), control };
  const view = (now = controls) => (
    <LeoContext value={store}>
      <JobControls jobId="14" controls={now} />
      <Toaster />
    </LeoContext>
  );
  const { rerender } = render(view());
  return {
    control,
    update: (now: typeof controls) => {
      rerender(view(now));
    },
  };
};

const names = () => screen.getAllByRole('button').map(({ textContent }) => textContent);
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) =>
  act(async () => {
    fireEvent.click(button(name));
    await Promise.resolve();
  });

/** React Aria moves the focus a frame later for those who use a screen reader. */
const expectFocusOn = (name: string) =>
  vi.waitFor(() => {
    expect(document.activeElement).toBe(button(name));
  });

describe('pausing', () => {
  it('pauses a job that runs, and resumes a paused one', async () => {
    const { control, update } = open();
    expect(names()).toEqual(['Pause', 'Stop']);
    await press('Pause');
    update(CONTROLS.paused);
    expect(names()).toEqual(['Resume', 'Stop']);
    await press('Resume');
    expect(control.mock.calls.map(([id, action]) => `${id} ${action}`)).toEqual([
      '14 pause',
      '14 resume',
    ]);
  });

  it('is off while the job waits', async () => {
    const { control } = open(CONTROLS.waiting);
    await press('Pause');
    expect(control).not.toHaveBeenCalled();
    expect(button('Pause').ariaDisabled).toBe('true');
    expect(button('Stop').ariaDisabled).toBeNull();
  });

  it('says why Leo refuses', async () => {
    open(CONTROLS.running, 'The job waits for your answer.');
    await press('Pause');
    expect(screen.getByText('The job waits for your answer.')).toBeTruthy();
  });
});

describe('stopping', () => {
  it('asks first, with the focus on the answer', async () => {
    const { control } = open();
    await press('Stop');
    expect(names()).toEqual(['Stop job', 'Keep']);
    await expectFocusOn('Stop job');
    expect(control).not.toHaveBeenCalled();
    await press('Stop job');
    expect(control.mock.calls).toEqual([['14', 'stop', undefined]]);
    expect(names()).toEqual(['Pause', 'Stop']);
    await expectFocusOn('Stop');
  });

  it.each([
    ['Keep', () => press('Keep')],
    ['Escape', () => fireEvent.keyDown(button('Stop job'), { key: 'Escape' })],
  ])('can be backed out of with %s', async (_name, backOut) => {
    const { control } = open();
    // The page has just opened, and nothing may take the focus, a frame later either.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(document.body);
    await press('Stop');
    fireEvent.keyDown(button('Stop job'), { key: 'x' });
    expect(names()).toEqual(['Stop job', 'Keep']);
    await backOut();
    expect(names()).toEqual(['Pause', 'Stop']);
    await expectFocusOn('Stop');
    expect(control).not.toHaveBeenCalled();
  });

  it('does not ask about a job that ended by itself', async () => {
    const { update } = open();
    await press('Stop');
    update(CONTROLS.done);
    expect(names()).toEqual(['Pause', 'Stop']);
    expect(button('Stop').ariaDisabled).toBe('true');
    await expectFocusOn('Stop');
  });
});
