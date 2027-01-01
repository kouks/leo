import { type ReactNode, useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  activityOf,
  FAILED_RUN,
  SENT_BACK_RUN,
  SENT_BACK_TWICE,
  SPEC_RUN,
  WORKING_RUN,
} from '@/data/activityFixture';
import { CONTROLS } from '@/data/controlsFixture';
import { fixtureStore, jobOf, TEMPLATE } from '@/data/leoFixture';
import { LOGIN, LOGIN_DIFFS, LOGIN_OPENED, LOGIN_UNREAD } from '@/data/loginFixture';
import { LeoContext } from '@/data/useLeo';

import { StepCards } from '../StepCards/StepCards';
import { ActivityList, type ActivityListProps } from './ActivityList';

const Demo = (props: ActivityListProps) => {
  const [opened, setOpened] = useState(props.opened);
  return (
    <ActivityList
      {...props}
      opened={opened}
      onOpenChange={(run, isOpen) => {
        setOpened({ ...opened, [run]: isOpen });
      }}
    />
  );
};

/** As the Job screen has them: the run that the pointer or the focus is on lights its step's card. */
const WithCards = (props: ActivityListProps) => {
  const [lit, setLit] = useState<string | null>(null);
  return (
    <>
      <StepCards
        steps={props.steps}
        job={{ status: 'running', currentStep: 'review' }}
        runs={{ spec: 1, build: 2, checks: 2, review: 1 }}
        lit={lit}
      />
      <Demo
        {...props}
        onLight={(step, isLit) => {
          // A run that the focus leaves must not put out the one that the pointer is on.
          setLit((current) => (isLit ? step : current === step ? null : current));
        }}
      />
    </>
  );
};

const inLeo = (view: ReactNode) => (
  <LeoContext value={fixtureStore({ runDiffs: LOGIN_DIFFS })}>{view}</LeoContext>
);

const meta = {
  title: 'Jobs/ActivityList',
  component: ActivityList,
  args: {
    activity: SENT_BACK_TWICE,
    steps: TEMPLATE.steps,
    job: jobOf(),
    opened: {},
    onOpenChange: () => undefined,
  },
  parameters: { layout: 'fullscreen' },
  render: (args) => inLeo(<Demo {...args} />),
} satisfies Meta<typeof ActivityList>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A job with all that its runs made. The agent at work takes a message. */
export const WholeStory: Story = {
  args: {
    activity: LOGIN,
    opened: LOGIN_OPENED,
    controls: CONTROLS.running,
    unread: LOGIN_UNREAD,
  },
  render: (args) => inLeo(<WithCards {...args} />),
};

export const WholeStoryPhone: Story = {
  ...WholeStory,
  globals: { viewport: { value: 'mobile1' } },
};

/** By its checks, and then by its review. */
export const SentBackTwice: Story = {};

export const OneRun: Story = {
  args: { activity: activityOf([{ run: ['spec', 1], said: [['Read the ticket']] }]) },
};

/** What happens to the job stands between the runs. */
export const AboutTheJob: Story = {
  args: {
    activity: activityOf([SPEC_RUN, WORKING_RUN, 'Paused by you', 'Resumed', 'Paused by you']),
    job: jobOf({ status: 'paused' }),
  },
};

export const Done: Story = {
  args: {
    activity: activityOf([
      SPEC_RUN,
      'Paused by you',
      'Resumed',
      {
        run: ['watch_ci', 1],
        said: [['Waiting for CI']],
        end: ['Passed', { outcome: 'pass', to: null, isBack: false, note: null }],
      },
      'Done',
    ]),
    job: jobOf({ status: 'done' }),
  },
};

export const Long: Story = {
  args: {
    activity: activityOf([
      FAILED_RUN,
      SENT_BACK_RUN,
      {
        run: ['build', 2],
        said: [
          [
            'The limiter counts an attempt again after its window has moved on, so I keep the time of each attempt and drop the ones that are older than the window',
          ],
          [
            'Running',
            'npm test -- packages/server/src/authentication/limiter/slidingWindow.test.ts',
          ],
        ],
      },
    ]),
  },
  decorators: [
    (StoryView) => (
      <div style={{ maxWidth: 320 }}>
        <StoryView />
      </div>
    ),
  ],
};
