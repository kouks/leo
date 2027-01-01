import type { Meta, StoryObj } from '@storybook/react-vite';

import { CONTROLS, IN_SCRIPT } from '@/data/controlsFixture';
import { fixtureStore } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { MessageBox } from './MessageBox';

const meta = {
  title: 'Jobs/MessageBox',
  component: MessageBox,
  args: { jobId: '14', controls: CONTROLS.running },
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore()}>
        <div style={{ maxWidth: 288 }}>
          <StoryView />
        </div>
      </LeoContext>
    ),
  ],
} satisfies Meta<typeof MessageBox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Working: Story = {};
export const InScript: Story = { args: { controls: IN_SCRIPT } };
export const Waiting: Story = { args: { controls: CONTROLS.waiting } };
export const Paused: Story = { args: { controls: CONTROLS.paused } };
export const Over: Story = { args: { controls: CONTROLS.done } };
