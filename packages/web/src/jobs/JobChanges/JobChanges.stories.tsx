import type { Meta, StoryObj } from '@storybook/react-vite';

import type { JobDiff } from '@leo/core/api';

import { LIMITER, WITHOUT_LINES } from '@/data/changesFixture';
import { fixtureStore } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { JobChanges } from './JobChanges';

const withChanges = (changes: JobDiff | 'failed'): Pick<Story, 'decorators'> => ({
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore({ diff: { jobId: '14', changes } })}>
        <StoryView />
      </LeoContext>
    ),
  ],
});

const meta = {
  title: 'Jobs/JobChanges',
  component: JobChanges,
  args: { job: { id: '14', commit: 'f00d' } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof JobChanges>;

export default meta;

type Story = StoryObj<typeof meta>;

const files = [LIMITER, ...Object.values(WITHOUT_LINES)];

export const Default: Story = withChanges({ files, isCut: false });

export const TooBig: Story = withChanges({
  files: [
    ...files,
    ...Array.from({ length: 40 }, (_, index) => ({ ...LIMITER, path: `src/page${index}.ts` })),
  ],
  isCut: true,
});

export const NoChanges: Story = withChanges({ files: [], isCut: false });

export const Failed: Story = withChanges('failed');
