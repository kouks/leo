import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { userEvent } from 'storybook/test';

import { NumberField, type NumberFieldProps } from './NumberField';

const Editable = (props: NumberFieldProps) => {
  const [value, setValue] = useState(props.value);
  return (
    <div style={{ maxWidth: 120 }}>
      <NumberField {...props} value={value} onChange={setValue} />
    </div>
  );
};

const meta = {
  title: 'Controls/NumberField',
  component: NumberField,
  args: { label: 'Max rounds', value: 3, minValue: 1, maxValue: 10, onChange: () => undefined },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof NumberField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Focused: Story = {
  play: async () => {
    await userEvent.tab();
  },
};

export const Invalid: Story = { args: { errorMessage: 'Allow at least 2' } };

export const Disabled: Story = { args: { disabledReason: 'The job has started' } };
