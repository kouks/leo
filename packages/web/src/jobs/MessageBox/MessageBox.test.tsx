import { useState } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { CONTROLS } from '@/data/controlsFixture';
import { fixtureStore } from '@/data/leoFixture';
import type { LeoStore } from '@/data/leoStore';
import { LeoContext } from '@/data/useLeo';
import { Toaster } from '@/ui/Toaster/Toaster';
import { clearToast } from '@/ui/toasts';

import { MessageBox, type MessageBoxProps } from './MessageBox';

afterEach(() => {
  act(clearToast);
});

type Control = LeoStore['control'];

const Demo = (props: Pick<MessageBoxProps, 'controls'>) => {
  const [text, setText] = useState('');
  return <MessageBox {...props} jobId="14" to="Review" text={text} onTextChange={setText} />;
};

const open = (controls = CONTROLS.running, answer: () => Promise<string | null> = accept) => {
  const control = vi.fn<Control>(answer);
  render(
    <LeoContext value={{ ...fixtureStore(), control }}>
      <Demo controls={controls} />
      <Toaster />
    </LeoContext>,
  );
  return control;
};
const accept = () => Promise.resolve(null);

const box = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Message Review' });
const button = (name: string) => screen.getByRole('button', { name });
const type = (value: string) => {
  fireEvent.change(box(), { target: { value } });
};
const press = (name: string) =>
  act(async () => {
    fireEvent.click(button(name));
    await Promise.resolve();
  });
const isOff = (name: string) => button(name).ariaDisabled === 'true';

it('sends what was typed, and clears', async () => {
  const control = open();
  type('  Keep it small\n');
  await press('Send');
  expect(control.mock.calls).toEqual([['14', 'message', { text: 'Keep it small' }]]);
  expect(box().value).toBe('');
});

it.each(['ctrlKey', 'metaKey'])('sends with Enter and %s, which alone makes a line', (held) => {
  const control = open();
  type('Keep it small');
  fireEvent.keyDown(box(), { key: 'Enter' });
  fireEvent.keyDown(box(), { key: 'x', [held]: true });
  expect(control).not.toHaveBeenCalled();
  fireEvent.keyDown(box(), { key: 'Enter', [held]: true });
  expect(control).toHaveBeenCalledOnce();
});

it('sends nothing without words', async () => {
  const control = open();
  type(' \n');
  expect(isOff('Send')).toBe(true);
  await press('Send');
  fireEvent.keyDown(box(), { key: 'Enter', ctrlKey: true });
  expect(control).not.toHaveBeenCalled();
});

it('keeps the words when Leo refuses, and says why', async () => {
  open(CONTROLS.running, () => Promise.resolve('The job is over.'));
  type('Keep it small');
  await press('Send');
  expect(box().value).toBe('Keep it small');
  expect(screen.getByText('The job is over.')).toBeTruthy();
});

it('keeps what was typed while the last message was on its way', async () => {
  const sent = Promise.withResolvers<null>();
  const control = open(CONTROLS.running, () => sent.promise);
  type('Keep it small');
  await press('Send');
  await press('Send');
  type('And fast');
  await act(async () => {
    sent.resolve(null);
    await sent.promise;
  });
  expect(control).toHaveBeenCalledOnce();
  expect(box().value).toBe('And fast');
});

it('interrupts', async () => {
  const control = open();
  await press('Interrupt');
  expect(control.mock.calls).toEqual([['14', 'interrupt', undefined]]);
});

it('takes a message while the job is paused', () => {
  open(CONTROLS.paused);
  type('Keep it small');
  expect([isOff('Send'), isOff('Interrupt')]).toEqual([false, true]);
});
