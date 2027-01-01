import type { Meta, StoryObj } from '@storybook/react-vite';

import { LinkButton } from '@/ui/LinkButton/LinkButton';

import { Bar } from '../Bar/Bar';
import { Shell } from './Shell';

const meta = {
  title: 'Layout/Shell',
  component: Shell,
  args: {
    current: 'dashboard',
    children: (
      <Bar
        title="Dashboard"
        end={
          <LinkButton href="#new" icon="plus" variant="primary">
            New job
          </LinkButton>
        }
      />
    ),
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Shell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };

export const PlanUsage: Story = {
  args: {
    plan: {
      used: 0.62,
      resetsAt: new Date(Date.now() + 2 * 3_600_000).toISOString(),
      isReached: false,
    },
  },
};

export const Waiting: Story = { args: { waitingCount: 2 } };

export const Reconnecting: Story = { args: { isReconnecting: true } };
