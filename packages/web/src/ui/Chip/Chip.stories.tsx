import type { Meta, StoryObj } from '@storybook/react-vite';

import { Chip } from './Chip';

const meta = {
  title: 'Controls/Chip',
  component: Chip,
} satisfies Meta<typeof Chip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Plain: Story = { args: { children: 'Paused' } };

export const Outline: Story = { args: { children: 'latest · r7', tone: 'outline' } };

export const Wait: Story = { args: { children: 'Question', tone: 'wait' } };

export const Run: Story = { args: { children: 'Working', tone: 'run' } };

export const Bad: Story = { args: { children: 'Stopped', tone: 'bad' } };
