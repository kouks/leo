import type { Meta, StoryObj } from '@storybook/react-vite';

import { FAILED } from '@/data/changesFixture';

import { CheckList } from './CheckList';

const meta = {
  title: 'Jobs/CheckList',
  component: CheckList,
  args: { checks: FAILED },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof CheckList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const OneFailed: Story = {};

export const Passed: Story = {
  args: { checks: FAILED.map((check) => ({ ...check, exitCode: 0 })) },
};
