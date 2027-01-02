import type { Meta, StoryObj } from '@storybook/react-vite';

import { detailOf, ticketOf } from '@/data/leoFixture';

import { JobFacts } from './JobFacts';

const meta = {
  title: 'Jobs/JobFacts',
  component: JobFacts,
  args: {
    template: { title: 'Implement a feature', href: '#templates/implement-feature' },
    started: '12:31',
    usage: '184k tokens',
    inputs: detailOf().inputs,
  },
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
export const NoInputs: Story = { args: { started: '4 Jan, 12:31', usage: null, inputs: [] } };

/** Long names are cut, and a job from an old log has no addresses. */
export const LongAndOld: Story = {
  args: {
    template: { title: 'Implement a feature with two reviews', href: '#templates/two-reviews' },
    inputs: [
      ticketOf('LIN-455', 'Let people choose a light, dark or system theme'),
      {
        type: 'notion.page',
        ref: '1c9f2e70-5b1a-80d3-9a4e-d2f6b8a07c11',
        title: 'Design tokens',
      },
    ],
  },
};
