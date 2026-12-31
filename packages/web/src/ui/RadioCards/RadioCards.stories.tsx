import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { userEvent } from 'storybook/test';

import { RadioCards, type RadioCardsProps } from './RadioCards';

const Editable = (props: RadioCardsProps) => {
  const [value, setValue] = useState(props.value);
  return (
    <div style={{ maxWidth: 640 }}>
      <RadioCards {...props} value={value} onChange={setValue} />
    </div>
  );
};

const meta = {
  title: 'Controls/RadioCards',
  component: RadioCards,
  args: {
    label: 'Template',
    options: [
      { id: 'feature', label: 'Implement a feature' },
      { id: 'bug', label: 'Fix a bug' },
      { id: 'project', label: 'Plan a project' },
    ],
    value: 'feature',
    onChange: () => undefined,
  },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof RadioCards>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Chosen: Story = {};

export const Focused: Story = {
  play: async () => {
    await userEvent.tab();
  },
};

export const LabelHidden: Story = { args: { isLabelHidden: true } };

export const Invalid: Story = { args: { errorMessage: 'This template has a problem' } };

export const Disabled: Story = { args: { disabledReason: 'The job has started' } };

/** The cards wrap where they don't fit. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 280 }}>
        <Story />
      </div>
    ),
  ],
};
