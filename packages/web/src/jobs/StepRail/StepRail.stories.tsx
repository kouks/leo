import type { Meta, StoryObj } from '@storybook/react-vite';

import { StepRail } from './StepRail';

const meta = {
  title: 'Jobs/StepRail',
  component: StepRail,
  args: {
    steps: [
      { key: 'spec', name: 'Spec' },
      { key: 'build', name: 'Build' },
      { key: 'checks', name: 'Checks' },
      { key: 'review', name: 'Review' },
      { key: 'open_pr', name: 'Open PR' },
    ],
  },
} satisfies Meta<typeof StepRail>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Waiting: Story = { args: { job: { status: 'waiting', currentStep: 'spec' } } };

export const Working: Story = { args: { job: { status: 'running', currentStep: 'build' } } };

export const Held: Story = { args: { job: { status: 'paused', currentStep: 'checks' } } };

export const LastStep: Story = { args: { job: { status: 'running', currentStep: 'open_pr' } } };

export const Done: Story = { args: { job: { status: 'done', currentStep: 'open_pr' } } };

const NARROW: Pick<Story, 'decorators'> = {
  decorators: [
    (StoryView) => (
      <div style={{ width: 300 }}>
        <StoryView />
      </div>
    ),
  ],
};

export const Narrow: Story = { ...Working, ...NARROW };

export const NarrowLastStep: Story = { ...LastStep, ...NARROW };
