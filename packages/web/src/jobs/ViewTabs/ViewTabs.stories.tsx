import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, screen, userEvent } from 'storybook/test';

import { ViewTabs } from './ViewTabs';

const meta = {
  title: 'Jobs/ViewTabs',
  component: ViewTabs,
  args: {
    builtIn: [
      { id: 'active', name: 'Active', href: '#active', count: 6 },
      { id: 'needs-you', name: 'Needs you', href: '#needs-you', count: 4 },
      { id: 'finished', name: 'Finished', href: '#finished' },
      { id: 'all', name: 'All', href: '#all' },
    ],
    saved: [
      { id: '1', name: 'acme/web', href: '#1' },
      { id: '2', name: 'Sent back', href: '#2', count: 5 },
    ],
    current: 'active',
    onCreate: fn(),
    onRename: fn(),
    onDelete: fn(),
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof ViewTabs>;

export default meta;

type Story = StoryObj<typeof meta>;

const PHONE = { globals: { viewport: { value: 'mobile1' } } };

export const BuiltIn: Story = {};
export const BuiltInPhone: Story = { ...PHONE };
export const NoneSaved: Story = { args: { saved: [] } };
export const Own: Story = { args: { current: '2' } };
/** It scrolls to the view on screen. */
export const OwnPhone: Story = { ...Own, ...PHONE };

const openOptions = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'View options' }));
};
const choose = async (name: string) => {
  await openOptions();
  await userEvent.click(await screen.findByRole('menuitem', { name }));
};

export const Options: Story = { ...Own, play: openOptions };
export const Renaming: Story = { ...Own, play: () => choose('Rename') };
export const Deleting: Story = { ...Own, play: () => choose('Delete') };
export const DeletingPhone: Story = { ...Deleting, ...PHONE };

export const NewView: Story = {
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'New view' }));
  },
};

export const NewViewWithoutName: Story = {
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'New view' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));
  },
};
