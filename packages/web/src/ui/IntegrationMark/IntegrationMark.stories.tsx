import type { Meta, StoryObj } from '@storybook/react-vite';

import { IntegrationMark } from './IntegrationMark';

const meta = {
  title: 'Controls/IntegrationMark',
  component: IntegrationMark,
  args: { id: 'linear' },
} satisfies Meta<typeof IntegrationMark>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Small: Story = {};

export const Large: Story = { args: { size: 'large' } };

/** One whose mark the web doesn't have. */
export const Unknown: Story = { args: { id: 'sentry', size: 'large' } };
