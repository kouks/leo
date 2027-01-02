import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from 'storybook/test';

import { TEMPLATE } from '@/data/leoFixture';

import { StepCards } from './StepCards';

const meta = {
  title: 'Jobs/StepCards',
  component: StepCards,
  args: {
    steps: TEMPLATE.steps,
    job: { status: 'running', currentStep: 'review' },
    runs: { spec: 1, build: 2, checks: 2, review: 1 },
    lit: null,
    onShow: () => undefined,
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof StepCards>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Build and Checks ran twice. */
export const Working: Story = {};

export const Waiting: Story = {
  args: { job: { status: 'waiting', currentStep: 'your_review' }, runs: {} },
};

export const Held: Story = { args: { job: { status: 'paused', currentStep: 'checks' } } };

export const Done: Story = { args: { job: { status: 'done', currentStep: 'watch_ci' } } };

/** The pointer is on a run of Build. */
export const Lit: Story = { args: { lit: 'build' } };

/** The pointer is on the card itself. A step that has yet to run has nothing to open. */
export const Hovered: Story = {
  play: async ({ canvas }) => {
    await userEvent.hover(canvas.getByRole('button', { name: /Spec/ }));
  },
};

/** It went back, so later steps have run before. */
export const SentBack: Story = {
  args: {
    job: { status: 'running', currentStep: 'build' },
    runs: { spec: 1, build: 3, checks: 2, review: 1 },
  },
};

/** With a few steps, each card has room for the badge beside the name. */
export const Wide: Story = {
  args: {
    steps: TEMPLATE.steps.slice(0, 4),
    job: { status: 'running', currentStep: 'checks' },
  },
};

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };
