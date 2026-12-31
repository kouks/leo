import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@/ui/Button/Button';

import { Bar } from './Bar';

const meta = {
  title: 'Layout/Bar',
  component: Bar,
  args: { title: 'Dashboard' },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Bar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TitleOnly: Story = {};

export const WithBackAndActions: Story = {
  args: {
    title: 'Login rate limit',
    back: { href: '#dashboard', label: 'Dashboard' },
    end: (
      <>
        <Button>Pause</Button>
        <Button>Stop</Button>
      </>
    ),
  },
};
