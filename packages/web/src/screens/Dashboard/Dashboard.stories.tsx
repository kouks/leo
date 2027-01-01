import type { Meta, StoryObj } from '@storybook/react-vite';

import { fixtureStore, jobOf, TEMPLATE, ticketOf } from '@/data/leoFixture';
import type { LeoState } from '@/data/leoState';
import { LeoContext } from '@/data/useLeo';

import { Dashboard } from './Dashboard';

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const WORKING = [
  jobOf({
    id: '12',
    name: 'Login rate limit',
    source: ticketOf('LIN-471'),
    round: 2,
    updatedAt: minutesAgo(0),
  }),
  jobOf({
    id: '9',
    name: 'Invoice PDF footer',
    source: ticketOf('LIN-440'),
    currentStep: 'watch_ci',
    updatedAt: minutesAgo(4),
  }),
  jobOf({
    id: '8',
    name: 'Password reset',
    source: ticketOf('LIN-463'),
    status: 'paused',
    updatedAt: minutesAgo(130),
  }),
];

const WAITING = [
  jobOf({
    status: 'waiting',
    currentStep: 'spec',
    waitingOn: { kind: 'question', ask: 'Should the export include archived rows?' },
    updatedAt: minutesAgo(2),
    seq: 30,
  }),
  jobOf({
    id: '11',
    name: 'Dark mode settings',
    source: ticketOf('LIN-455'),
    status: 'waiting',
    currentStep: 'your_review',
    waitingOn: { kind: 'question', ask: 'Approve this change?' },
    updatedAt: minutesAgo(9),
    seq: 20,
  }),
];

/** The screen with a store that holds this and never changes. */
const withLeo = (state: Partial<LeoState>): Pick<Story, 'decorators'> => ({
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore({ templates: [TEMPLATE], ...state })}>
        <StoryView />
      </LeoContext>
    ),
  ],
});

const meta = {
  title: 'Screens/Dashboard',
  component: Dashboard,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Dashboard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Waiting: Story = withLeo({ jobs: [...WAITING, ...WORKING] });
export const NothingWaiting: Story = withLeo({ jobs: WORKING });
export const NoJobs: Story = withLeo({ jobs: [] });
export const Phone: Story = {
  ...withLeo({ jobs: [...WAITING, ...WORKING] }),
  globals: { viewport: { value: 'mobile1' } },
};
