import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { userEvent } from 'storybook/test';

import { Select, type SelectProps } from './Select';

const Editable = (props: SelectProps) => {
  const [value, setValue] = useState(props.value);
  return (
    <div style={{ maxWidth: 220 }}>
      <Select {...props} value={value} onChange={setValue} />
    </div>
  );
};

const meta = {
  title: 'Controls/Select',
  component: Select,
  args: {
    label: 'Model',
    options: [
      { id: 'opus', label: 'Opus' },
      { id: 'sonnet', label: 'Sonnet' },
      { id: 'haiku', label: 'Haiku' },
    ],
    value: 'opus',
    onChange: () => undefined,
  },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof Select>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Chosen: Story = {};

export const Empty: Story = { args: { value: null } };

export const Focused: Story = {
  play: async () => {
    await userEvent.tab();
  },
};

export const Open: Story = {
  play: async () => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
  },
};

export const Inline: Story = { args: { isInline: true } };

export const Invalid: Story = { args: { value: null, errorMessage: 'Choose a model' } };

export const Disabled: Story = { args: { disabledReason: 'The job has started' } };

export const LongName: Story = {
  args: {
    label: 'Repository',
    options: [{ id: 'long', label: 'acme/a-repository-with-quite-a-long-name' }],
    value: 'long',
  },
};
