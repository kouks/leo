import type { Meta, StoryObj } from '@storybook/react-vite';

import { ACTIVE_JOBS, FINISHED_JOBS, SENT_BACK, WORKING } from '@/data/jobsFixture';
import { fixtureStore, jobOf, TEMPLATE } from '@/data/leoFixture';
import type { LeoState } from '@/data/leoState';
import { LeoContext } from '@/data/useLeo';

import { Jobs } from './Jobs';

/** The screen with a store that holds this and never changes. */
const withLeo = (state: Partial<LeoState> = {}): Pick<Story, 'decorators'> => ({
  decorators: [
    (StoryView) => (
      <LeoContext
        value={fixtureStore({
          templates: [TEMPLATE],
          jobs: ACTIVE_JOBS,
          finished: FINISHED_JOBS,
          views: [SENT_BACK],
          ...state,
        })}
      >
        <StoryView />
      </LeoContext>
    ),
  ],
});

const meta = {
  title: 'Screens/Jobs',
  component: Jobs,
  args: { query: '' },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Jobs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Active: Story = withLeo();
export const NothingWaiting: Story = withLeo({ jobs: WORKING });
export const NeedsYou: Story = { ...withLeo(), args: { query: '?view=needs-you' } };
export const Finished: Story = { ...withLeo(), args: { query: '?view=finished' } };

const many = Array.from({ length: 31 }, (_, index) =>
  jobOf({
    ...FINISHED_JOBS[index % FINISHED_JOBS.length],
    id: String(31 - index),
    seq: 31 - index,
  }),
);
export const ManyFinished: Story = {
  ...withLeo({ finished: many }),
  args: { query: '?view=finished' },
};
export const All: Story = { ...withLeo(), args: { query: '?view=all' } };
export const GroupedByStatus: Story = { ...withLeo(), args: { query: '?view=all&group=status' } };
export const OwnView: Story = { ...withLeo(), args: { query: '?view=1' } };
export const OwnViewChanged: Story = {
  ...withLeo(),
  args: { query: '?view=1&status=running&group=none' },
};
export const NoJobs: Story = withLeo({ jobs: [], finished: [], views: [] });

const PHONE = { viewport: { value: 'mobile1' } } as const;
export const Phone: Story = { ...Active, globals: PHONE };
export const PhoneList: Story = { ...GroupedByStatus, globals: PHONE };
