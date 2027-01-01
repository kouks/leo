import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import type { Activity } from '@leo/core/activity';

import {
  activityOf,
  FAILED_RUN,
  SENT_BACK_RUN,
  SPEC_RUN,
  WORKING_RUN,
} from '@/data/activityFixture';
import { jobOf, TEMPLATE } from '@/data/leoFixture';

import { partsOf, type Run } from '../activityParts';
import { StepRun, type StepRunProps } from './StepRun';

/** The newest run of a job that did this. */
const runOf = (activity: readonly Activity[]): Run => {
  const run = partsOf(activity).find((part) => 'lines' in part);
  if (run === undefined) throw new Error('No step has run');
  return run;
};

const Demo = (props: StepRunProps) => {
  const [isOpen, setOpen] = useState(props.isOpen);
  return <StepRun {...props} isOpen={isOpen} onOpenChange={setOpen} />;
};

const meta = {
  title: 'Jobs/StepRun',
  component: StepRun,
  args: {
    run: runOf(activityOf([SPEC_RUN])),
    steps: TEMPLATE.steps,
    job: jobOf(),
    seen: Infinity,
    isOpen: false,
    onOpenChange: () => undefined,
  },
  render: (args) => <Demo {...args} />,
} satisfies Meta<typeof StepRun>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Working: Story = { args: { run: runOf(activityOf([WORKING_RUN])), isOpen: true } };

export const Done: Story = {};

/** A review that asks for changes. */
export const SentBack: Story = { args: { run: runOf(activityOf([SENT_BACK_RUN])) } };

export const FailedCheck: Story = {
  args: { run: runOf(activityOf([FAILED_RUN])), isOpen: true },
};

export const WaitingForYou: Story = {
  args: {
    run: runOf(
      activityOf([
        {
          run: ['spec', 1],
          said: [['Read the ticket'], ['Should the export include archived rows?']],
        },
      ]),
    ),
    job: jobOf({
      status: 'waiting',
      waitingOn: { kind: 'question', ask: 'Should the export include archived rows?' },
    }),
    isOpen: true,
  },
};

const NOTE =
  'The limiter counts an attempt again after its window has moved on, so a slow typist is locked out after three. Count each attempt once, and add a test that moves the clock past the window.';

export const LongNote: Story = {
  args: {
    run: runOf(
      activityOf([
        {
          ...SENT_BACK_RUN,
          run: ['review', 2],
          end: ['Changes requested', { outcome: 'changes', to: 'build', isBack: true, note: NOTE }],
        },
      ]),
    ),
    isOpen: true,
  },
  decorators: [
    (StoryView) => (
      <div style={{ width: 320 }}>
        <StoryView />
      </div>
    ),
  ],
};
