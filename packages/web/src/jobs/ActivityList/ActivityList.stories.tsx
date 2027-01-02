import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import { activityOf, FAILED_RUN, SENT_BACK_RUN, WORKING_RUN } from '@/data/activityFixture';
import { CONTROLS } from '@/data/controlsFixture';
import { fixtureStore, jobOf, TEMPLATE } from '@/data/leoFixture';
import {
  LOGIN,
  LOGIN_DIFFS,
  LOGIN_OPENED,
  LOGIN_SPEC_RUN,
  LOGIN_UNREAD,
} from '@/data/loginFixture';
import { THEME_DONE } from '@/data/themeFixture';
import { LeoContext } from '@/data/useLeo';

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
    activity: LOGIN,
    steps: TEMPLATE.steps,
    job: jobOf(),
    opened: {},
    onOpenChange: () => undefined,
  },
  parameters: { layout: 'fullscreen' },
  render: (args) => (
    <LeoContext value={fixtureStore({ runDiffs: LOGIN_DIFFS })}>
      <Demo {...args} />
    </LeoContext>
  ),
} satisfies Meta<typeof ActivityList>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A job with all that its runs made. The agent at work takes a message. */
export const WholeStory: Story = {
  args: {
    opened: LOGIN_OPENED,
    message: { controls: CONTROLS.running, text: '', onTextChange: () => undefined },
    unread: LOGIN_UNREAD,
  },
};

export const WholeStoryPhone: Story = {
  ...WholeStory,
  globals: { viewport: { value: 'mobile1' } },
};

/** The pointer is on the card of Build, above the list. */
export const Lit: Story = { args: { lit: 'build' } };

export const OneRun: Story = {
  args: { activity: activityOf([{ run: ['spec', 1], said: [['Read the ticket']] }]) },
};

/** What happens to the job stands between the runs. */
export const AboutTheJob: Story = {
  args: {
    activity: activityOf([
      LOGIN_SPEC_RUN,
      WORKING_RUN,
      'Paused by you',
      'Resumed',
      'Paused by you',
    ]),
    job: jobOf({ status: 'paused' }),
  },
};

export const Done: Story = { args: { activity: THEME_DONE, job: jobOf({ status: 'done' }) } };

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
