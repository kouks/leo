import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from 'storybook/test';

import { CONTROLS } from '@/data/controlsFixture';
import { fixtureStore } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { MessageBox, type MessageBoxProps } from './MessageBox';

const Demo = (props: MessageBoxProps) => {
  const [text, setText] = useState(props.text);
  return <MessageBox {...props} text={text} onTextChange={setText} />;
};

const meta = {
  title: 'Jobs/MessageBox',
  component: MessageBox,
  args: {
    jobId: '14',
    controls: CONTROLS.running,
    to: 'Review',
    text: '',
    onTextChange: () => undefined,
  },
  render: (args) => <Demo {...args} />,
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore()}>
        <StoryView />
      </LeoContext>
    ),
  ],
} satisfies Meta<typeof MessageBox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Working: Story = {};

export const TwoLines: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(
      canvas.getByRole('textbox'),
      'Check that a successful sign-in does not count as an attempt.{enter}Keep it small.',
    );
  },
};

/** There is nothing to interrupt. */
export const Paused: Story = { args: { controls: CONTROLS.paused } };
