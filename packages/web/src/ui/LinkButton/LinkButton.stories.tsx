import type { Meta, StoryObj } from '@storybook/react-vite';

import { LinkButton } from './LinkButton';

const meta = {
  title: 'Controls/LinkButton',
  component: LinkButton,
  args: { href: '#new' },
} satisfies Meta<typeof LinkButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: 'Cancel' } };

export const WithIcon: Story = {
  args: { children: 'New job', icon: 'plus', variant: 'primary' },
};

export const IconOnly: Story = {
  args: { icon: 'plus', label: 'New job', variant: 'quiet' },
};
