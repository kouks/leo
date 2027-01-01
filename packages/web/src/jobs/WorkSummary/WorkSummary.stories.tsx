import type { Meta, StoryObj } from '@storybook/react-vite';

import { fixtureStore } from '@/data/leoFixture';
import { THEME_DIFF, THEME_WORK } from '@/data/themeFixture';
import { LeoContext } from '@/data/useLeo';

import { WorkSummary } from './WorkSummary';

const meta = {
  title: 'Jobs/WorkSummary',
  component: WorkSummary,
  args: THEME_WORK,
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore({ diff: { jobId: '14', changes: THEME_DIFF } })}>
        <StoryView />
      </LeoContext>
    ),
  ],
} satisfies Meta<typeof WorkSummary>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const OnlyChanges: Story = { args: { spec: null, checks: [] } };
