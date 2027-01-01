import type { Meta, StoryObj } from '@storybook/react-vite';

import { detailOf } from '@/data/leoFixture';

import { ActivityList } from './ActivityList';

const { activity } = detailOf();

const meta = {
  title: 'Jobs/ActivityList',
  component: ActivityList,
  args: { activity },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof ActivityList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Long: Story = {
  args: {
    activity: [
      {
        seq: 12,
        at: '2026-01-05T12:40:00.000Z',
        text: 'Build, round 2. From Checks: 1 of 212 tests failed, because the limiter counts an attempt again after its window has moved on',
      },
      {
        seq: 11,
        at: '2026-01-05T12:39:00.000Z',
        text: 'Running',
        code: 'npm test -- packages/server/src/authentication/limiter/slidingWindow.test.ts',
      },
      ...activity,
    ],
  },
  decorators: [
    (StoryView) => (
      <div style={{ maxWidth: 420 }}>
        <StoryView />
      </div>
    ),
  ],
};
