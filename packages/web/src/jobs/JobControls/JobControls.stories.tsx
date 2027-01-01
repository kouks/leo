import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';

import { CONTROLS } from '@/data/controlsFixture';
import { fixtureStore } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { JobControls } from './JobControls';

const meta = {
  title: 'Jobs/JobControls',
  component: JobControls,
  args: { jobId: '14', controls: CONTROLS.running },
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore()}>
        <StoryView />
      </LeoContext>
    ),
  ],
} satisfies Meta<typeof JobControls>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Working: Story = {};
export const Stopping: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Stop' }));
  },
};
export const Waiting: Story = { args: { controls: CONTROLS.waiting } };
export const Paused: Story = { args: { controls: CONTROLS.paused } };
export const Over: Story = { args: { controls: CONTROLS.done } };
