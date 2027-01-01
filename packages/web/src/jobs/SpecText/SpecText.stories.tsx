import type { Meta, StoryObj } from '@storybook/react-vite';

import { SPEC } from '@/data/leoFixture';

import { SpecText } from './SpecText';

const meta = {
  title: 'Jobs/SpecText',
  component: SpecText,
  args: { spec: SPEC },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SpecText>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithCode: Story = {
  args: {
    spec: [
      ...SPEC,
      { kind: 'heading', text: 'Example' },
      { kind: 'code', text: "toCsv([{ id: 1, name: 'Ada' }]);\n// id,name\n// 1,Ada" },
    ],
  },
};
