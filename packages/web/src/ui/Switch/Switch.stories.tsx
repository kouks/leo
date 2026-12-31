import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { userEvent } from 'storybook/test';

import { Switch, type SwitchProps } from './Switch';

const Editable = (props: SwitchProps) => {
  const [isSelected, setSelected] = useState(props.isSelected);
  return (
    <div style={{ maxWidth: 320 }}>
      <Switch {...props} isSelected={isSelected} onChange={setSelected} />
    </div>
  );
};

const meta = {
  title: 'Controls/Switch',
  component: Switch,
  args: { label: 'Approve spec first', isSelected: true, onChange: () => undefined },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof Switch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const On: Story = {};

export const Off: Story = { args: { isSelected: false } };

export const Focused: Story = {
  play: async () => {
    await userEvent.tab();
  },
};

export const LabelHidden: Story = { args: { label: 'Linear', isLabelHidden: true } };

export const Disabled: Story = { args: { disabledReason: 'The job has started' } };
