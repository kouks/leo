import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, screen, userEvent } from 'storybook/test';

import { filteredBy, QUICK } from '../choicesFixture';
import { FilterMenu } from './FilterMenu';

const meta = {
  title: 'Jobs/FilterMenu',
  component: FilterMenu,
  args: {
    quick: QUICK,
    properties: filteredBy({ Status: ['Working', 'Failed'] }),
    onQuick: fn(),
    onChoose: fn(),
  },
} satisfies Meta<typeof FilterMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

const PHONE = { globals: { viewport: { value: 'mobile1' } } };

export const Shut: Story = {};

export const Open: Story = {
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));
  },
};
export const OpenPhone: Story = { ...Open, ...PHONE };

export const Searched: Story = {
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));
    await userEvent.keyboard('st');
  },
};

export const NoMatch: Story = {
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));
    await userEvent.keyboard('colour');
  },
};

export const SecondList: Story = {
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Status' }));
  },
};
export const SecondListPhone: Story = { ...SecondList, ...PHONE };
