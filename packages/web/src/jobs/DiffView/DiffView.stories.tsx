import type { Meta, StoryObj } from '@storybook/react-vite';

import { LIMITER, WITHOUT_LINES } from '@/data/changesFixture';

import { DiffView } from './DiffView';

const meta = {
  title: 'Jobs/DiffView',
  component: DiffView,
  args: { file: LIMITER },
} satisfies Meta<typeof DiffView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Binary: Story = { args: { file: WITHOUT_LINES.binary } };

export const TooLong: Story = { args: { file: WITHOUT_LINES.long } };

export const Renamed: Story = { args: { file: WITHOUT_LINES.renamed } };
