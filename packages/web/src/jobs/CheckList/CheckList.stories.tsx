import type { Meta, StoryObj } from '@storybook/react-vite';

import { FAILED, PASSED } from '@/data/changesFixture';

import { CheckList } from './CheckList';

const meta = {
  title: 'Jobs/CheckList',
  component: CheckList,
  args: { checks: FAILED },
} satisfies Meta<typeof CheckList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const OneFailed: Story = {};

export const WithOutput: Story = { args: { isOpen: true } };

export const Passed: Story = { args: { checks: PASSED } };
