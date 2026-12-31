import type { Meta, StoryObj } from '@storybook/react-vite';

import { detailOf } from '@/data/leoFixture';

import { JobFacts } from './JobFacts';

const meta = {
  title: 'Jobs/JobFacts',
  component: JobFacts,
  args: { template: 'Implement a feature', started: '12:31', inputs: detailOf().inputs },
  decorators: [
    (StoryView) => (
      <div style={{ width: 288 }}>
        <StoryView />
      </div>
    ),
  ],
} satisfies Meta<typeof JobFacts>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const NoInputs: Story = { args: { started: '4 Jan, 12:31', inputs: [] } };
