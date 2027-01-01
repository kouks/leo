import type { Meta, StoryObj } from '@storybook/react-vite';

import { TextLink } from './TextLink';

const meta = {
  title: 'Controls/TextLink',
  component: TextLink,
  args: { children: 'LIN-455' },
} satisfies Meta<typeof TextLink>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { href: 'https://linear.app/acme/issue/LIN-455' } };
export const NoLink: Story = {};
