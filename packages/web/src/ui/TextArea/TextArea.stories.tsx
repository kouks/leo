import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { TextArea, type TextAreaProps } from './TextArea';

const Editable = (props: TextAreaProps) => {
  const [value, setValue] = useState(props.value);
  return (
    <div style={{ width: 300 }}>
      <TextArea {...props} value={value} onChange={setValue} />
    </div>
  );
};

const meta = {
  title: 'Controls/TextArea',
  component: TextArea,
  args: { label: 'Notes', value: '', onChange: () => undefined },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof TextArea>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { placeholder: 'Anything the agent should know', rows: 3 } };

/** The placeholder says it already. */
export const LabelHidden: Story = {
  args: { label: 'What should change', isLabelHidden: true, placeholder: 'What should change' },
};

export const Invalid: Story = {
  args: {
    label: 'What should change',
    isLabelHidden: true,
    placeholder: 'What should change',
    errorMessage: 'Say what should change',
  },
};
