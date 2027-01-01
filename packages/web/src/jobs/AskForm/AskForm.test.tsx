import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { Ask } from '@leo/core/ask';

import { APPROVAL, PERMISSION, QUESTION } from '@/data/askFixture';

import { AskForm } from './AskForm';

const open = (ask: Ask) => {
  const handleAnswer = vi.fn();
  render(<AskForm ask={ask} onAnswer={handleAnswer} />);
  return handleAnswer;
};
const button = (name: string) => screen.getByRole('button', { name });
const type = (name: string, value: string) => {
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
};
const buttons = () => screen.getAllByRole('button').map(({ textContent }) => textContent);

it('has a button for each choice, and room for another answer', () => {
  const handleAnswer = open(QUESTION);
  expect(buttons()).toEqual(['Active rows only', 'Include archived', 'Send']);
  screen.getByText('The ticket says “all rows”. Archived rows are hidden in the app today.');
  fireEvent.click(button('Include archived'));
  expect(handleAnswer.mock.calls).toEqual([[{ choice: 'all' }]]);
});

it('sends words once there are some, with the button or Enter', () => {
  const handleAnswer = open(QUESTION);
  const send = () => button('Send');
  expect(send().getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(send());
  type('Another answer', '  ');
  fireEvent.submit(screen.getByRole('textbox', { name: 'Another answer' }));
  expect(handleAnswer).not.toHaveBeenCalled();

  type('Another answer', ' Only mine ');
  expect(send().hasAttribute('aria-disabled')).toBe(false);
  fireEvent.click(send());
  expect(handleAnswer.mock.calls).toEqual([[{ text: 'Only mine' }]]);
});

it('takes no words where only the choices count', () => {
  const handleAnswer = open(PERMISSION);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByText('npm install --save-dev fast-check').tagName).toBe('CODE');
  screen.getByText('“A property test would cover the edge cases”');
  // The owner sees what "always" stands for before they choose it.
  expect(buttons()).toEqual(['Allow once', 'Always allow npm install', 'Deny']);
  fireEvent.click(button('Always allow npm install'));
  expect(handleAnswer.mock.calls).toEqual([[{ choice: 'always' }]]);
});

it('sends back only with a note, and approves without one', () => {
  const handleAnswer = open(APPROVAL);
  const sendBack = () => button('Send back to Build');
  expect(sendBack().getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(sendBack());
  expect(handleAnswer).not.toHaveBeenCalled();
  fireEvent.click(button('Approve'));
  type('What should change', 'Keep the old route ');
  fireEvent.click(sendBack());
  expect(handleAnswer.mock.calls).toEqual([
    [{ choice: 'approve' }],
    [{ choice: 'changes', note: 'Keep the old route' }],
  ]);
});

it('says why a button is off', async () => {
  open(APPROVAL);
  button('Send back to Build').focus();
  fireEvent.keyDown(document.body, { key: 'Tab' });
  fireEvent.focus(button('Send back to Build'));
  expect((await screen.findByRole('tooltip')).textContent).toBe('Say what should change first');
});

it('explains the choices that have something to explain', () => {
  const choices = [{ id: 'all', label: 'Everything', hint: 'Archived rows too' }];
  open({ ...QUESTION, choices });
  expect(screen.getByRole('term').textContent).toBe('Everything');
  expect(screen.getByRole('definition').textContent).toBe('Archived rows too');
});
