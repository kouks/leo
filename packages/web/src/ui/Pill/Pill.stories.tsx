import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';

import { Pill } from './Pill';

const meta = {
  title: 'Controls/Pill',
  component: Pill,
} satisfies Meta<typeof Pill>;

export default meta;

type Story = StoryObj<typeof meta>;

export const InsideLeo: Story = {
  args: { label: 'Implement a feature', icon: 'templates', href: '#templates/implement-feature' },
};

export const Ticket: Story = {
  args: {
    label: 'Dark mode settings',
    reference: 'LIN-455',
    integration: 'linear',
    href: 'https://linear.app/acme/issue/LIN-455',
  },
};

export const Page: Story = {
  args: { label: 'Design tokens', integration: 'notion', href: 'https://www.notion.so/acme' },
};

export const Repository: Story = {
  args: { label: 'acme/web', integration: 'github', href: 'https://github.com/acme/web' },
};

/** An integration the web has no mark for shows its first letter. */
export const UnknownIntegration: Story = {
  args: {
    label: 'Checkout page',
    reference: 'SHOP-12',
    integration: 'jira',
    href: 'https://jira.example.com/SHOP-12',
  },
};

export const NoLink: Story = {
  args: { label: 'Dark mode settings', reference: 'LIN-455', integration: 'linear' },
};

export const LongLabel: Story = {
  args: {
    ...Ticket.args,
    label: 'Let people choose a light, dark or system theme',
  },
  decorators: [
    (StoryView) => (
      <div style={{ width: 240 }}>
        <StoryView />
      </div>
    ),
  ],
};

export const Hovered: Story = {
  args: Ticket.args,
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('link'));
  },
};

export const Focused: Story = {
  args: Ticket.args,
  play: async () => {
    await userEvent.tab();
  },
};
