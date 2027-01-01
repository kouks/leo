import type { Meta, StoryObj } from '@storybook/react-vite';

import type { JobDetail, JobSummary } from '@leo/core/api';

import { SENT_BACK_TWICE } from '@/data/activityFixture';
import { itemOf } from '@/data/askFixture';
import { CONTROLS } from '@/data/controlsFixture';
import { detailOf, fixtureStore, jobOf, SPEC } from '@/data/leoFixture';
import type { LeoState } from '@/data/leoState';
import { LeoContext } from '@/data/useLeo';

import { Job } from './Job';

const withJob = (detail: LeoState['details'][string]): Pick<Story, 'decorators'> => ({
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore({ details: { '14': detail } })}>
        <StoryView />
      </LeoContext>
    ),
  ],
});

const withSummary = (changes: Partial<JobSummary>, more: Partial<JobDetail> = {}) => {
  const summary = jobOf(changes);
  return withJob(detailOf({ summary, spec: SPEC, controls: CONTROLS[summary.status], ...more }));
};
const sentBack = withSummary({ round: 3 }, { activity: SENT_BACK_TWICE });

const meta = {
  title: 'Screens/Job',
  component: Job,
  args: { id: '14' },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Job>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Working: Story = sentBack;
export const Waiting: Story = withJob(
  detailOf({
    summary: jobOf({
      status: 'waiting',
      waitingOn: { kind: 'question', ask: 'Should the export include archived rows?' },
    }),
    spec: SPEC,
    item: itemOf(),
    controls: CONTROLS.waiting,
  }),
);
export const Paused: Story = withSummary({ status: 'paused' });
export const Stopped: Story = withSummary({ status: 'stopped' });
export const Failed: Story = withSummary({ status: 'failed' });
export const Done: Story = withSummary({ status: 'done', currentStep: 'watch_ci' });
export const Missing: Story = withJob('missing');
export const Phone: Story = {
  ...sentBack,
  globals: { viewport: { value: 'mobile1' } },
};
