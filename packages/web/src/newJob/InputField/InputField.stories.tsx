import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { screen, userEvent } from 'storybook/test';

import { fixtureStore } from '@/data/leoFixture';
import {
  PAGES,
  PAGES_INPUT,
  REPOSITORIES,
  REPOSITORY_INPUT,
  TICKET,
  TICKET_INPUT,
} from '@/data/newJobFixture';
import { LeoContext } from '@/data/useLeo';

import { NOTHING } from '../given';
import { InputField, type InputFieldProps } from './InputField';

const STORE = fixtureStore();

const Editable = (props: InputFieldProps) => {
  const [given, setGiven] = useState(props.given);
  return (
    <LeoContext value={STORE}>
      <div style={{ maxWidth: 320 }}>
        <InputField {...props} given={given} onChange={setGiven} />
      </div>
    </LeoContext>
  );
};

const meta = {
  title: 'NewJob/InputField',
  component: InputField,
  args: { input: TICKET_INPUT, given: NOTHING, onChange: () => undefined },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof InputField>;

export default meta;

type Story = StoryObj<typeof meta>;

const press: NonNullable<Story['play']> = async ({ canvas }) => {
  await userEvent.click(canvas.getByRole('button', { name: /GitHub|Notion/ }));
  await screen.findByRole('option', { name: /web|Data/ });
};

/** Its ID is typed, and what it stands for shows under it. */
export const Typed: Story = { args: { given: { text: 'LIN-482', found: [TICKET] } } };

export const Unknown: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('textbox'), 'LIN-1');
    await canvas.findAllByText('Linear has no ticket "LIN-1"');
  },
};

export const Picked: Story = {
  args: { input: REPOSITORY_INPUT, given: { text: '', found: REPOSITORIES.slice(0, 1) } },
};
export const Picking: Story = { args: { input: REPOSITORY_INPUT }, play: press };

export const Many: Story = { args: { input: PAGES_INPUT, given: { text: '', found: PAGES } } };
export const Adding: Story = {
  args: { input: PAGES_INPUT, given: { text: '', found: PAGES.slice(0, 1) } },
  play: press,
};

export const SwitchedOff: Story = {
  args: { input: PAGES_INPUT, offReason: 'Notion is switched off' },
};
