import type { Meta, StoryObj } from '@storybook/react-vite';

import { Expired } from './Expired';

const meta = {
  title: 'Screens/Expired',
  component: Expired,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Expired>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
