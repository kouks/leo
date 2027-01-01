import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { APPROVAL, PERMISSION, QUESTION } from '@/data/askFixture';

import { AskForm } from './AskForm';

const meta = {
  title: 'Jobs/AskForm',
  component: AskForm,
  args: { ask: QUESTION, onAnswer: fn() },
  decorators: [
    (StoryView) => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <StoryView />
      </div>
    ),
  ],
} satisfies Meta<typeof AskForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Question: Story = {};

export const Permission: Story = { args: { ask: PERMISSION } };

/** Sending back takes a note. */
export const Approval: Story = { args: { ask: APPROVAL } };
