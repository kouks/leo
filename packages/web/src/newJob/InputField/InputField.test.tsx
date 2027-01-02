import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import { fixtureStore } from '@/data/leoFixture';
import {
  NEW_JOB,
  PAGES,
  PAGES_INPUT,
  REPOSITORY_INPUT,
  TICKET,
  TICKET_INPUT,
} from '@/data/newJobFixture';
import { LeoContext } from '@/data/useLeo';

import { type Given, NOTHING } from '../given';
import { InputField, type InputFieldProps } from './InputField';

const given = vi.fn<(next: Given) => void>();
const search = vi.fn(NEW_JOB.search);
beforeEach(() => {
  vi.clearAllMocks();
});

const Editable = (props: Omit<InputFieldProps, 'onChange'>) => {
  const [value, setValue] = useState(props.given);
  const handleChange = (next: Given) => {
    given(next);
    setValue(next);
  };
  return <InputField {...props} given={value} onChange={handleChange} />;
};
const show = (props: Pick<InputFieldProps, 'input'> & Partial<InputFieldProps>) => {
  render(
    <LeoContext value={{ ...fixtureStore(), newJob: { ...NEW_JOB, search } }}>
      <Editable given={NOTHING} {...props} />
    </LeoContext>,
  );
};

const type = (text: string) => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
};
/** What a screen reader says with the field. */
const described = (text: string) =>
  waitFor(() =>
    screen.getByRole('textbox', { description: (said: string) => said.trim() === text }),
  );
const open = async (name: RegExp) => {
  const button = screen.getByRole('button', { name });
  act(() => {
    button.focus();
  });
  fireEvent.click(button);
  return screen.findByRole('listbox');
};
const options = () => screen.queryAllByRole('option').map(({ textContent }) => textContent);

it('shows what a typed ID stands for, and says so', async () => {
  show({ input: TICKET_INPUT });
  type(' LIN-482 ');
  await described('CSV export');
  expect(screen.getByRole('status').textContent).toBe('CSV export');
  expect(given.mock.calls).toEqual([
    [{ text: ' LIN-482 ', found: [] }],
    [{ text: ' LIN-482 ', found: [TICKET] }],
  ]);
  type('');
  await waitFor(() => {
    expect(screen.queryByText('CSV export')).toBeNull();
  });
  expect(given).toHaveBeenLastCalledWith(NOTHING);
});

it('looks for nothing any more once the field is empty', async () => {
  show({ input: TICKET_INPUT });
  type('LIN-482');
  type('');
  await new Promise((resolve) => setTimeout(resolve, 350));
  expect(given).toHaveBeenLastCalledWith(NOTHING);
});

it('marks a typed ID that stands for nothing, until it changes', async () => {
  show({ input: TICKET_INPUT });
  type('LIN-1');
  await described('Linear has no ticket "LIN-1"');
  expect(screen.getByRole('textbox').ariaInvalid).toBe('true');
  expect(screen.getByRole('status').textContent).toBe('Linear has no ticket "LIN-1"');
  type('LIN-48');
  expect(screen.getByRole('textbox').ariaInvalid).toBeNull();
});

it('picks one from what Leo finds', async () => {
  show({ input: REPOSITORY_INPUT });
  await open(/Choose GitHub repository/);
  await waitFor(() => {
    expect(options()).toEqual(['acme/web', 'acme/api']);
  });
  const find = screen.getByRole('searchbox', { name: 'Find GitHub repository' });
  fireEvent.change(find, { target: { value: 'API' } });
  await waitFor(() => {
    expect(options()).toEqual(['acme/api']);
  });
  fireEvent.click(screen.getByRole('option'));
  await waitFor(() => {
    expect(screen.queryByRole('listbox')).toBeNull();
  });
  screen.getByRole('button', { name: /^acme\/api GitHub repository/ });
  expect(given).toHaveBeenCalledExactlyOnceWith({
    text: '',
    found: [{ ref: 'acme/api', title: 'acme/api' }],
  });
  expect(search.mock.calls).toEqual([
    ['github.repository', ''],
    ['github.repository', 'API'],
  ]);
});

it('says why there is nothing to pick', async () => {
  const { promise, resolve } = Promise.withResolvers<Awaited<ReturnType<typeof NEW_JOB.search>>>();
  search.mockReturnValueOnce(promise);
  show({ input: REPOSITORY_INPUT });
  const list = await open(/Choose/);
  within(list).getByText('Searching');
  await waitFor(() => {
    expect(search).toHaveBeenCalled();
  });
  resolve({ value: null, problem: { error: 'GitHub did not answer' } });
  await within(list).findByText('GitHub did not answer');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
  await within(list).findByText('No match');
});

it('takes several, and keeps the ones that a search leaves out', async () => {
  show({ input: PAGES_INPUT, given: { text: '', found: PAGES.slice(0, 1) } });
  await open(/^Add Notion pages/);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'model' } });
  await waitFor(() => {
    expect(options()).toEqual(['Data model']);
  });
  fireEvent.click(screen.getByRole('option'));
  expect(given).toHaveBeenLastCalledWith({ text: '', found: PAGES });
  // It stays open, for the next one.
  screen.getByRole('listbox');
});

it('takes one away, and goes on to the button that adds', () => {
  show({ input: PAGES_INPUT, given: { text: '', found: PAGES } });
  const chosen = () => screen.getAllByRole('listitem').map(({ textContent }) => textContent);
  expect(chosen()).toEqual(['Export guidelines', 'Data model']);
  fireEvent.click(screen.getByRole('button', { name: 'Remove Export guidelines' }));
  expect(chosen()).toEqual(['Data model']);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Add/ }));
});

it.each([TICKET_INPUT, REPOSITORY_INPUT, PAGES_INPUT])('says why $label is off', (input) => {
  show({ input, offReason: 'It is switched off' });
  const control = screen.getByRole(input.isTyped ? 'textbox' : 'button', {
    description: 'It is switched off',
  });
  expect(control).toHaveProperty('disabled', true);
});
