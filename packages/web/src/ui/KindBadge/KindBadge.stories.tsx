import type { Meta, StoryObj } from '@storybook/react-vite';

import { KindBadge } from './KindBadge';

const meta = {
  title: 'Controls/KindBadge',
  component: KindBadge,
} satisfies Meta<typeof KindBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Agent: Story = { args: { type: 'agent' } };

export const Script: Story = { args: { type: 'script' } };

export const Gate: Story = { args: { type: 'gate' } };

export const Action: Story = { args: { type: 'action' } };

export const You: Story = { args: { type: 'human' } };

export const Faint: Story = { args: { type: 'human', isFaint: true } };
