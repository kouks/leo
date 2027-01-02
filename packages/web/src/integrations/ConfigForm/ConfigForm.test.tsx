import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { GITHUB, LINEAR, NOTION } from '@/data/integrationsFixture';

import { ConfigForm, type ConfigFormProps } from './ConfigForm';

const open = (props: Partial<ConfigFormProps> = {}) => {
  const onSave = vi.fn<ConfigFormProps['onSave']>(() => Promise.resolve(null));
  render(<ConfigForm name="Linear" fields={LINEAR.fields} onSave={onSave} {...props} />);
  return onSave;
};
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const type = (name: string, value: string) => {
  fireEvent.change(field(name), { target: { value } });
};
const press = (name: string) =>
  act(() => Promise.resolve(fireEvent.click(screen.getByRole('button', { name }))));

it('only shows that Leo has a secret, and keeps it unless there is another', async () => {
  const onSave = open();
  expect(field('API key')).toMatchObject({ type: 'password', value: '', placeholder: 'Stored' });
  expect(field('Default team').value).toBe('LIN');
  type('Default team', '');
  await press('Save');
  expect(onSave).toHaveBeenLastCalledWith({ team: '' });

  type('API key', 'lin_api_2');
  await press('Save');
  expect(onSave).toHaveBeenLastCalledWith({ apiKey: 'lin_api_2', team: 'LIN' });
  expect(field('API key').value).toBe('');
});

it('says what is wrong with a field, and goes there', async () => {
  const refused = { error: 'Check the settings', fields: { token: 'Fill this in' } };
  const onSave = vi.fn(() => Promise.resolve(refused));
  open({ fields: NOTION.fields, onSave });
  expect(field('API token').placeholder).toBe('');
  await press('Save');
  expect(onSave).toHaveBeenCalledWith({ token: '' });
  screen.getByText('Fill this in');
  expect(document.activeElement).toBe(field('API token'));
  expect(screen.getByRole('alert').textContent).toBe('');
  type('API token', 'ntn_1');
  await press('Save');
  expect(onSave).toHaveBeenLastCalledWith({ token: 'ntn_1' });
});

it('says what the service has against it, and keeps what was typed', async () => {
  const error = 'Linear does not accept the API key';
  open({ onSave: () => Promise.resolve({ error }) });
  type('API key', 'lin_api_wrong');
  await press('Save');
  expect(screen.getByRole('alert').textContent).toBe(error);
  expect(field('API key').value).toBe('lin_api_wrong');
});

it('takes back a secret that the integration can do without, and no other', async () => {
  const onSave = open({ fields: GITHUB.fields });
  await press('Remove Token');
  expect(onSave).toHaveBeenCalledWith({ token: '' });
  open();
  expect(screen.queryByRole('button', { name: 'Remove API key' })).toBeNull();
});

it('is saved once, however often Save is pressed before the answer', async () => {
  const { promise, resolve } = Promise.withResolvers<null>();
  const onSave = vi.fn(() => promise);
  open({ onSave });
  await press('Save');
  await press('Saving');
  expect(onSave).toHaveBeenCalledOnce();
  await act(async () => {
    resolve(null);
    await promise;
  });
  screen.getByRole('button', { name: 'Save' });
});
