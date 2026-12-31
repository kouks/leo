import type { Meta, StoryObj } from '@storybook/react-vite';

import { System } from './System';

const meta = {
  title: 'System',
  component: System,
} satisfies Meta<typeof System>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
