import type { Meta, StoryObj } from '@storybook/react-vite';

import { TEMPLATE } from '@/data/leoFixture';

import { StepList } from './StepList';

const meta = {
  title: 'NewJob/StepList',
  component: StepList,
  args: { steps: TEMPLATE.steps },
  decorators: [
    (StoryView) => (
      <div style={{ width: 288 }}>
        <StoryView />
      </div>
    ),
  ],
} satisfies Meta<typeof StepList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
