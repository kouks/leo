import { describe, expect, it } from 'vitest';

import { stageStates } from './stages';

const STEPS = ['spec', 'build', 'checks'].map((key) => ({ key, name: key }));

describe('stageStates', () => {
  it.each([
    ['running', 'now'],
    ['waiting', 'wait'],
    ['paused', 'held'],
    ['stopped', 'held'],
    ['failed', 'held'],
  ] as const)('shows the step of a job that is %s as %s', (status, state) => {
    expect(stageStates(STEPS, { status, currentStep: 'build' })).toEqual(['done', state, 'ahead']);
  });

  it('shows every step of a finished job as done', () => {
    const job = { status: 'done', currentStep: 'checks' } as const;
    expect(stageStates(STEPS, job)).toEqual(['done', 'done', 'done']);
  });

  it('shows no step as reached before the first one starts', () => {
    const job = { status: 'running', currentStep: null } as const;
    expect(stageStates(STEPS, job)).toEqual(['ahead', 'ahead', 'ahead']);
  });
});
