import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from 'storybook/test';

import { Tabs } from './Tabs';

const text = (words: string) => <p style={{ padding: '16px 24px' }}>{words}</p>;

const meta = {
  title: 'Controls/Tabs',
  component: Tabs,
  args: {
    label: 'About the job',
    tabs: [
      { id: 'activity', label: 'Activity', content: text('Checks passed') },
      { id: 'spec', label: 'Spec', content: text('Export the current table view as CSV.') },
      { id: 'diff', label: 'Diff', content: text('No changes yet') },
    ],
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Tabs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Focused: Story = {
  play: async ({ canvas }) => {
    // The tabs need a second render before they are there.
    await canvas.findByRole('tab', { name: 'Activity' });
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
  },
};
