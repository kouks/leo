import type { Meta, StoryObj } from '@storybook/react-vite';

import { ticketOf } from '@/data/leoFixture';

import { FinishedTable } from './FinishedTable';

const job = {
  id: '9',
  name: 'Invoice PDF footer',
  source: ticketOf('LIN-440'),
  template: { title: 'Implement a feature', href: '#templates/implement-feature' },
  ending: { label: 'Done', tone: 'plain' },
  rounds: 2,
  finished: '12:36',
  href: '#jobs/9',
} as const;

const meta = {
  title: 'Jobs/FinishedTable',
  component: FinishedTable,
  args: {
    jobs: [
      job,
      {
        ...job,
        id: '7',
        name: 'Avatar upload',
        source: ticketOf('LIN-438'),
        rounds: 1,
        ending: { label: 'Stopped', tone: 'bad' },
        finished: '4 Jan, 16:20',
      },
      {
        ...job,
        id: '6',
        name: 'Team invites',
        source: ticketOf('LIN-436'),
        rounds: 1,
        ending: { label: 'Failed', tone: 'bad' },
        finished: '3 Jan, 09:05',
      },
    ],
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof FinishedTable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const EveryEnding: Story = {};
