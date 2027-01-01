import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from 'storybook/test';

import { CONTROLS, IN_SCRIPT } from '@/data/controlsFixture';
import { fixtureStore } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { MessageBox } from './MessageBox';

const meta = {
  title: 'Jobs/MessageBox',
  component: MessageBox,
  args: { jobId: '14', controls: CONTROLS.running, to: 'Review' },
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

export const InScript: Story = { args: { controls: IN_SCRIPT } };
export const Waiting: Story = { args: { controls: CONTROLS.waiting } };
export const Paused: Story = { args: { controls: CONTROLS.paused } };
export const Over: Story = { args: { controls: CONTROLS.done } };
