import type { Meta, StoryObj } from '@storybook/react-vite';

import { LineCounts } from './LineCounts';

const meta = {
  title: 'Jobs/LineCounts',
  component: LineCounts,
  args: { added: 57, removed: 9 },
} satisfies Meta<typeof LineCounts>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Both: Story = {};

export const OnlyAdded: Story = { args: { removed: 0 } };
