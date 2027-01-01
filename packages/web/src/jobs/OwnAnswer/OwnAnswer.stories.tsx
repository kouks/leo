import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { OwnAnswer } from './OwnAnswer';

const meta = {
  title: 'Jobs/OwnAnswer',
  component: OwnAnswer,
  args: { onAnswer: fn() },
} satisfies Meta<typeof OwnAnswer>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
