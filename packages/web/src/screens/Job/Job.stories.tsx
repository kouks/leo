import type { Meta, StoryObj } from '@storybook/react-vite';

import type { Activity } from '@leo/core/activity';
import type { JobDetail, JobSummary } from '@leo/core/api';
import type { Ask } from '@leo/core/ask';

import { activityOf } from '@/data/activityFixture';
import { itemOf, PLAN, QUESTION } from '@/data/askFixture';
import { CONTROLS } from '@/data/controlsFixture';
import { detailOf, fixtureStore, jobOf, ticketOf } from '@/data/leoFixture';
import type { LeoState } from '@/data/leoState';
import {
  LOGIN,
  LOGIN_DIFFS,
  LOGIN_SPEC_RUN,
  LOGIN_UNREAD,
  loginActivity,
} from '@/data/loginFixture';
import { THEME_ASK, THEME_DIFF, THEME_DONE, THEME_WAITING } from '@/data/themeFixture';
import { LeoContext } from '@/data/useLeo';
import { Toaster } from '@/ui/Toaster/Toaster';

import { Job } from './Job';

const withJob = (
  detail: LeoState['details'][string],
  state: Partial<LeoState> = {},
): Pick<Story, 'decorators'> => ({
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore({ details: { '14': detail }, ...state })}>
        <StoryView />
        <Toaster />
      </LeoContext>
    ),
  ],
});

/** A job that did this, and was last heard of then. */
const jobThatDid = (
  activity: readonly Activity[],
  summary: Partial<JobSummary>,
  more: Partial<JobDetail> = {},
) => {
  const job = jobOf({ tokens: 184_321, updatedAt: activity[0]?.at ?? '', ...summary });
  const [, repository] = detailOf().inputs;
  const inputs = [job.source, repository].flatMap((input) => input ?? []);
  return detailOf({ summary: job, controls: CONTROLS[job.status], activity, inputs, ...more });
};

/** Its checks sent it back once, and a review is at work. */
const login = (
  summary: Partial<JobSummary>,
  activity = LOGIN,
  more: Partial<JobDetail> = {},
): Pick<Story, 'decorators'> => {
  const name = 'Login rate limit';
  const about = { name, source: ticketOf('LIN-471', name), currentStep: 'review', round: 2 };
  const detail = jobThatDid(activity, { ...about, ...summary }, { unread: LOGIN_UNREAD, ...more });
  return withJob(detail, { runDiffs: LOGIN_DIFFS });
};

/** A change that its owner has to approve. */
const theme = (summary: Partial<JobSummary>, activity: readonly Activity[], ask?: Ask) => {
  const name = 'Dark mode settings';
  const about = { name, source: ticketOf('LIN-455', name), commit: 'f00d' };
  const item = ask === undefined ? null : { ...itemOf(ask), step: 'your_review' };
  const detail = jobThatDid(activity, { ...about, ...summary }, { item });
  return withJob(detail, { diff: { jobId: '14', changes: THEME_DIFF } });
};

const meta = {
  title: 'Screens/Job',
  component: Job,
  args: { id: '14' },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Job>;

export default meta;

type Story = StoryObj<typeof meta>;

const PHONE = { globals: { viewport: { value: 'mobile1' } } };

/** The agent at work takes a message. Point at a run, and its step's card lights up. */
export const Working: Story = login({});

/** An agent asks something, in the middle of its run. */
export const Asking: Story = login(
  { status: 'waiting', waitingOn: { kind: 'question', ask: QUESTION.prompt } },
  LOGIN,
  { item: { ...itemOf(QUESTION), step: 'review' } },
);

/** The owner wanted to see the spec before anything is built. */
export const Plan: Story = login(
  {
    ...{ status: 'waiting', currentStep: 'spec', round: 1 },
    waitingOn: { kind: 'plan', ask: PLAN.prompt },
  },
  activityOf([LOGIN_SPEC_RUN, PLAN.prompt]),
  { item: { ...itemOf(PLAN), step: 'spec' }, unread: [] },
);

/** With what is being approved. */
export const Approval: Story = theme(
  {
    status: 'waiting',
    currentStep: 'your_review',
    waitingOn: { kind: 'question', ask: THEME_ASK.prompt },
  },
  THEME_WAITING,
  THEME_ASK,
);

/** What it is told now is the first thing that its agent hears. */
export const Paused: Story = login({ status: 'paused' }, loginActivity('Paused by you'));
export const Stopped: Story = login({ status: 'stopped' }, loginActivity('Stopped by you'));
export const Failed: Story = login(
  { status: 'failed' },
  loginActivity('Failed: Review ran out of time'),
);
export const Done: Story = theme({ status: 'done', currentStep: 'watch_ci' }, THEME_DONE);
export const Missing: Story = withJob('missing');

export const WorkingPhone: Story = { ...Working, ...PHONE };
export const ApprovalPhone: Story = { ...Approval, ...PHONE };
