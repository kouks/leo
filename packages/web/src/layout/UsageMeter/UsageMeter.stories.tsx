import type { Meta, StoryObj } from '@storybook/react-vite';

import { UsageMeter } from './UsageMeter';

const resetsAt = new Date(Date.now() + 2 * 3_600_000).toISOString();

const meta = {
  title: 'Layout/UsageMeter',
  component: UsageMeter,
  args: { plan: { used: 0.62, resetsAt, isReached: false } },
} satisfies Meta<typeof UsageMeter>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Known: Story = {};

export const Reached: Story = { args: { plan: { used: 1, resetsAt, isReached: true } } };

export const ReachedWithoutShare: Story = {
  args: { plan: { used: null, resetsAt, isReached: true } },
};
