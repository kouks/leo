import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { userEvent } from 'storybook/test';

import { Toggles, type TogglesProps } from './Toggles';

const Editable = (props: TogglesProps) => {
  const [value, setValue] = useState(props.value);
  return <Toggles {...props} value={value} onChange={setValue} />;
};

const meta = {
  title: 'Controls/Toggles',
  component: Toggles,
  args: {
    label: 'Columns',
    options: ['Source', 'Template', 'Step', 'Rounds'].map((label) => ({ id: label, label })),
    value: ['Source', 'Step'],
    onChange: () => undefined,
  },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof Toggles>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SomeOn: Story = {};

export const Focused: Story = {
  play: async () => {
    await userEvent.tab();
  },
};
