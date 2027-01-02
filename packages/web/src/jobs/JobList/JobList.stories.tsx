import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, userEvent } from 'storybook/test';

import { ticketOf } from '@/data/leoFixture';

import type { ListedJob } from '../listedJob';
import { JobList, type JobListProps } from './JobList';

const STEPS = ['Spec', 'Build', 'Checks', 'Review', 'Evaluate', 'Your review', 'Open PR'];

const job = (
  id: string,
  step: number,
  rest: Pick<ListedJob, 'name' | 'status' | 'statusLabel' | 'changed'> & Partial<ListedJob>,
): ListedJob => ({
  id,
  source: ticketOf(`LIN-${470 + Number(id)}`),
  template: { title: 'Implement a feature', href: '#templates/implement-feature' },
  step: { name: STEPS[step - 1] ?? 'Watch CI', place: step, of: 8 },
  rounds: '1 of 3',
  usage: `${Number(id) * 12}k tokens`,
  started: '12:31',
  href: `#jobs/${id}`,
  ...rest,
});

const WAITING = [
  job('15', 4, {
    name: 'Search bug',
    status: 'waiting',
    statusLabel: 'Permission',
    rounds: '2 of 3',
    changed: '1 min',
  }),
  job('16', 2, {
    name: 'Billing revamp',
    status: 'waiting',
    statusLabel: 'Plan',
    source: null,
    template: { title: 'Plan a project', href: '#templates/plan-project' },
    step: { name: 'Approve plan', place: 2, of: 3 },
    changed: '20 min',
  }),
];
const WORKING = [
  job('12', 4, {
    name: 'Login rate limit',
    status: 'running',
    statusLabel: 'Working',
    changed: 'now',
  }),
  job('17', 1, {
    name: 'Audit log export for every workspace admin',
    status: 'running',
    statusLabel: 'Working',
    step: null,
    usage: null,
    changed: 'now',
  }),
];
const FAILED = [
  job('6', 3, {
    name: 'Webhook retries',
    status: 'failed',
    statusLabel: 'Failed',
    rounds: '3 of 3',
    started: '29 Dec, 09:05',
    changed: '4 d',
  }),
];
const DONE = [
  job('8', 8, { name: 'Dark mode', status: 'done', statusLabel: 'Done', changed: '2 d' }),
  job('3', 8, { name: 'Billing emails', status: 'done', statusLabel: 'Done', changed: '6 d' }),
];
const OTHERS = [
  job('11', 3, { name: 'CSV export', status: 'paused', statusLabel: 'Paused', changed: '3 h' }),
  job('5', 2, { name: 'Avatar upload', status: 'stopped', statusLabel: 'Stopped', changed: '5 d' }),
];

const meta = {
  title: 'Jobs/JobList',
  component: JobList,
  args: {
    columns: ['source', 'template', 'step', 'rounds', 'changed'],
    jobs: [...WAITING, ...WORKING, ...OTHERS, ...FAILED, ...DONE],
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof JobList>;

export default meta;

type Story = StoryObj<typeof meta>;

const PHONE = { globals: { viewport: { value: 'mobile1' } } };
const byStatus = (args: JobListProps) => (
  <>
    <JobList {...args} group={{ title: 'Waiting for you', count: 2 }} jobs={WAITING} />
    <JobList {...args} group={{ title: 'Working', count: 2 }} jobs={WORKING} />
    <JobList {...args} group={{ title: 'Failed', count: 1 }} jobs={FAILED} />
    <JobList
      {...args}
      group={{ title: 'Done', count: 19 }}
      jobs={DONE}
      more={{ count: 17, onPress: fn() }}
    />
  </>
);

export const ByStatus: Story = { render: byStatus };
export const ByStatusPhone: Story = { ...ByStatus, ...PHONE };

export const Ungrouped: Story = {};
export const UngroupedPhone: Story = { ...PHONE };

export const EveryColumn: Story = {
  args: { columns: ['source', 'template', 'step', 'rounds', 'usage', 'started', 'changed'] },
};
export const EveryColumnPhone: Story = { ...EveryColumn, ...PHONE };

export const FewColumns: Story = { args: { columns: ['step', 'usage'] } };
export const FewColumnsPhone: Story = { ...FewColumns, ...PHONE };

export const NoColumns: Story = { args: { columns: [] } };

export const RowFocused: Story = {
  play: async () => {
    await userEvent.tab();
  },
};
