import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { userEvent } from 'storybook/test';

import { TextField, type TextFieldProps } from './TextField';

const Editable = (props: TextFieldProps) => {
  const [value, setValue] = useState(props.value);
  return (
    <div style={{ width: 220 }}>
      <TextField {...props} value={value} onChange={setValue} />
    </div>
  );
};

const meta = {
  title: 'Controls/TextField',
  component: TextField,
  args: { label: 'Linear ticket', placeholder: 'LIN-000', value: '', onChange: () => undefined },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof TextField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Focused: Story = {
  args: { value: 'LIN-4' },
  play: async () => {
    await userEvent.tab();
  },
};

export const WithDescription: Story = { args: { value: 'LIN-482', description: 'CSV export' } };

export const Invalid: Story = {
  args: { value: 'LIN-9999', errorMessage: 'No ticket with that ID' },
};

export const Disabled: Story = {
  args: { value: 'LIN-482', disabledReason: 'The job has started' },
};

export const Password: Story = {
  args: { label: 'API key', placeholder: 'Paste a key', type: 'password', value: 'secret' },
};
