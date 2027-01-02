import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';

import { theme } from '@/theme/Theme.css';

import { AskRow } from './AskRow';

/** It lies on the tint of what waits for the owner. */
const meta = {
  title: 'Jobs/AskRow',
  component: AskRow,
  args: {
    kind: 'question',
    ask: 'Should the export include archived rows?',
    where: 'CSV export · Spec',
    ago: '2 min',
    href: '#jobs/14',
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (StoryView) => (
      <div style={{ padding: '6px 0', background: theme.colour.waitTint }}>
        <StoryView />
      </div>
    ),
  ],
} satisfies Meta<typeof AskRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Question: Story = {};

export const Permission: Story = {
  args: {
    kind: 'permission',
    ask: 'Run npm install --save-dev fast-check?',
    where: 'Search bug · Review',
  },
};

export const Review: Story = {
  args: { kind: 'review', ask: 'Approve this change?', where: 'Dark mode settings · Your review' },
};

export const Long: Story = {
  args: {
    ask: 'The ticket says “all rows”, and archived rows are hidden in the app today, so should the export include them, leave them out, or ask each time?',
  },
};

export const Hovered: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('link'));
  },
};

export const Focused: Story = {
  play: async () => {
    await userEvent.tab();
  },
};

export const Phone: Story = { ...Long, globals: { viewport: { value: 'mobile1' } } };
