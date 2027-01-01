import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  activityOf,
  FAILED_RUN,
  SENT_BACK_RUN,
  SENT_BACK_TWICE,
  SPEC_RUN,
  WORKING_RUN,
} from '@/data/activityFixture';
import { jobOf, TEMPLATE } from '@/data/leoFixture';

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
  render: (args) => <Demo {...args} />,
} satisfies Meta<typeof ActivityList>;

export default meta;

type Story = StoryObj<typeof meta>;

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
