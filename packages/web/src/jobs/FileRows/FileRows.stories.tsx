import type { Meta, StoryObj } from '@storybook/react-vite';

import { LIMITER, WITHOUT_LINES } from '@/data/changesFixture';

import { FileRows } from './FileRows';

const files = [LIMITER, ...Object.values(WITHOUT_LINES)];

const meta = {
  title: 'Jobs/FileRows',
  component: FileRows,
  args: { diff: { files, isCut: false } },
} satisfies Meta<typeof FileRows>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Shut: Story = {};

export const FirstOpen: Story = { args: { isFirstOpen: true } };

export const TooBig: Story = { args: { diff: { files, isCut: true } } };

export const Failed: Story = { args: { diff: 'failed' } };
