import type { Meta, StoryObj } from '@storybook/react-vite';

import { ActivityLine } from './ActivityLine';

const meta = {
  title: 'Jobs/ActivityLine',
  component: ActivityLine,
  args: { at: '2026-01-05T12:40:00.000Z', text: 'Read the ticket' },
} satisfies Meta<typeof ActivityLine>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithCode: Story = { args: { text: 'Edited', code: 'src/export/csv.ts' } };

export const FromTheOwner: Story = {
  args: { text: 'You: Keep it small', isFromOwner: true, isUnread: true },
};

export const Long: Story = {
  args: {
    text: 'Running',
    code: 'npm test -- packages/server/src/authentication/limiter/slidingWindow.test.ts',
  },
  decorators: [
    (StoryView) => (
      <div style={{ width: 320 }}>
        <StoryView />
      </div>
    ),
  ],
};
