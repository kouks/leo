import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { PickRow } from './PickRow';

const meta = {
  title: 'Controls/PickRow',
  component: PickRow,
  args: { isPicked: false, onPick: fn(), children: 'src/auth/limiter.ts' },
} satisfies Meta<typeof PickRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Picked: Story = { args: { isPicked: true } };
