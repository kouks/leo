import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, userEvent, within } from 'storybook/test';

import { Button } from './Button';

const meta = {
  title: 'Controls/Button',
  component: Button,
  args: { onPress: fn() },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: 'Send back' } };

/** One per view. */
export const Primary: Story = { args: { children: 'Approve', variant: 'primary' } };

export const Quiet: Story = { args: { children: 'Configure', variant: 'quiet' } };

export const Danger: Story = { args: { children: 'Stop job', variant: 'danger' } };

export const WithIcon: Story = {
  args: { children: 'New job', icon: 'plus', variant: 'primary' },
};

export const IconOnly: Story = {
  args: { icon: 'plus', label: 'New job', variant: 'quiet' },
};

export const Hovered: Story = {
  args: { children: 'Send back' },
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('button'));
  },
};

export const Pressed: Story = {
  args: { children: 'Send back' },
  play: async ({ canvasElement }) => {
    const target = within(canvasElement).getByRole('button');
    await userEvent.pointer({ keys: '[MouseLeft>]', target });
  },
};

/** The ring shows for the keyboard alone. */
export const Focused: Story = {
  args: { children: 'Send back' },
  play: async () => {
    await userEvent.tab();
  },
};

/** It keeps its focus, so its reason can be read. */
export const Disabled: Story = {
  args: { children: 'Save', variant: 'primary', disabledReason: 'Nothing has changed' },
  play: async () => {
    await userEvent.tab();
  },
};
