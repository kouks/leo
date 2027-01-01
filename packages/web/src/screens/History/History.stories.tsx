import type { Meta, StoryObj } from '@storybook/react-vite';

import type { FinishedJobs } from '@leo/core/api';

import { fixtureStore, jobOf, ticketOf } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { History } from './History';

const FINISHED = [
  jobOf({
    id: '9',
    name: 'Invoice PDF footer',
    source: ticketOf('LIN-440'),
    status: 'done',
    round: 2,
  }),
  jobOf({ id: '7', name: 'Avatar upload', source: ticketOf('LIN-438'), status: 'stopped' }),
  jobOf({ id: '6', name: 'Team invites', source: ticketOf('LIN-436'), status: 'failed' }),
];

const withFinished = (finished: FinishedJobs): Pick<Story, 'decorators'> => ({
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore({ finished })}>
        <StoryView />
      </LeoContext>
    ),
  ],
});

const meta = {
  title: 'Screens/History',
  component: History,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof History>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Some: Story = withFinished({ jobs: FINISHED, hasMore: false });
export const More: Story = withFinished({ jobs: FINISHED, hasMore: true });
export const None: Story = withFinished({ jobs: [], hasMore: false });
export const Phone: Story = { ...Some, globals: { viewport: { value: 'mobile1' } } };
