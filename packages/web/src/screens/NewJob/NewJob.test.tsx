import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INTEGRATIONS } from '@/data/integrationsFixture';
import { fixtureStore, TEMPLATE } from '@/data/leoFixture';
import type { LeoState } from '@/data/leoState';
import type { NewJobActions } from '@/data/newJobActions';
import { NEW_JOB, PLANNING } from '@/data/newJobFixture';
import { LeoContext } from '@/data/useLeo';
import { enter } from '@/theme/Enter.css';
import { clearToast, shownToast } from '@/ui/toasts';

import { NewJob } from './NewJob';

const ON = INTEGRATIONS.map((integration) => ({ ...integration, isEnabled: true }));

const start = vi.fn<NewJobActions['start']>();
const ahead = vi.fn<NewJobActions['ahead']>();
beforeEach(() => {
  history.replaceState({ from: '/?view=finished' }, '', '/new');
  start.mockReset().mockResolvedValue({ value: { id: '15' }, problem: null });
  ahead.mockReset().mockResolvedValue(0);
});
afterEach(() => {
  act(clearToast);
});

const open = async (state: Partial<LeoState> = {}) => {
  const store = {
    ...fixtureStore({ templates: [TEMPLATE, PLANNING], integrations: ON, ...state }),
    newJob: { ...NEW_JOB, start, ahead },
  };
  const view = render(
    <LeoContext value={store}>
      <NewJob />
    </LeoContext>,
  );
  await act(() => Promise.resolve());
  return view;
};

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const type = (name: string, text: string) => {
  fireEvent.change(field(name), { target: { value: text } });
};
const startButton = () => screen.getByRole('button', { name: /^Start/ });
/** Why Start does nothing, as its tooltip has it. */
const reason = async () => {
  const button = startButton();
  if (button.ariaDisabled === null) return null;
  act(() => {
    button.focus();
  });
  fireEvent.keyDown(document.body, { key: 'Tab' });
  const { textContent } = await screen.findByRole('tooltip');
  act(() => {
    button.blur();
  });
  return textContent;
};
const pick = async (button: RegExp, option: string) => {
  fireEvent.click(screen.getByRole('button', { name: button }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
const fill = async () => {
  type('Linear ticket', 'LIN-482');
  await screen.findAllByText('CSV export');
  await pick(/GitHub repository/, 'acme/web');
};
/** The list stays open for the next one, and hides the form until it is shut. */
const addPage = async () => {
  await pick(/Notion pages/, 'Data model');
  fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
};
const press = async () => {
  await act(async () => {
    fireEvent.click(startButton());
    await Promise.resolve();
  });
};
const template = (name: string) => {
  fireEvent.click(screen.getByRole('radio', { name }));
};
const steps = () => screen.getAllByRole('listitem').map(({ textContent }) => textContent);

describe('starting', () => {
  it('waits for what the job can’t do without, and says what that is', async () => {
    await open();
    expect(await reason()).toBe('Missing Linear ticket');
    type('Linear ticket', 'LIN-1');
    await screen.findAllByText('Linear has no ticket "LIN-1"');
    expect(await reason()).toBe('Unknown Linear ticket');
    type('Linear ticket', 'LIN-482');
    await screen.findAllByText('CSV export');
    expect(await reason()).toBe('Missing GitHub repository');
    fireEvent.submit(screen.getByRole('form'));
    expect(start).not.toHaveBeenCalled();
    await pick(/GitHub repository/, 'acme/web');
    expect(await reason()).toBeNull();
  });

  it('sends what is there, and opens the new job in the place of the form', async () => {
    await open();
    await fill();
    const pages = history.length;
    await press();
    expect(start.mock.calls).toEqual([
      [
        {
          template: 'implement-feature',
          inputs: { ticket: ['LIN-482'], repo: ['acme/web'] },
          approveSpec: true,
          draftPr: false,
        },
      ],
    ]);
    expect([location.pathname, history.length]).toEqual(['/jobs/15', pages]);
  });

  it('sends what the owner chose', async () => {
    await open();
    await fill();
    await addPage();
    type('Base branch', 'next');
    type('Max rounds', '5');
    fireEvent.blur(field('Max rounds'));
    type('Notes', 'Keep the signature.');
    fireEvent.click(screen.getByRole('switch', { name: 'Approve spec first' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Draft PR' }));
    await press();
    expect(start.mock.calls[0]?.[0]).toMatchObject({
      inputs: { docs: ['2'] },
      ...{ baseBranch: 'next', maxRounds: 5, notes: 'Keep the signature.' },
      ...{ approveSpec: false, draftPr: true },
    });
  });

  it('starts one job, however often it is pressed', async () => {
    start.mockReturnValue(new Promise(() => undefined));
    await open();
    await fill();
    await press();
    expect(startButton().textContent).toBe('Starting');
    await press();
    expect(start).toHaveBeenCalledOnce();
  });

  it('leaves the owner where they went in the meantime', async () => {
    const { promise, resolve } = Promise.withResolvers<Awaited<ReturnType<typeof start>>>();
    start.mockReturnValue(promise);
    const { unmount } = await open();
    await fill();
    await press();
    unmount();
    history.replaceState(null, '', '/');
    resolve({ value: { id: '15' }, problem: null });
    await promise;
    expect(location.pathname).toBe('/');
  });
});

describe('a refusal', () => {
  const refuse = (problem: object) => {
    start.mockResolvedValue({ value: null, problem: { error: 'Check it', ...problem } });
  };

  it('shows under each field, until the owner changes it', async () => {
    refuse({ fields: { repo: 'It is gone', baseBranch: 'No such branch', notes: 'Too long' } });
    await open();
    await fill();
    await press();
    for (const text of ['It is gone', 'No such branch', 'Too long']) screen.getByText(text);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /GitHub repository/ }));
    expect(shownToast()).toBeNull();
    act(() => {
      field('Base branch').focus();
    });
    type('Base branch', 'next');
    expect(screen.queryByText('No such branch')).toBeNull();
    screen.getByText('Too long');
    expect(document.activeElement).toBe(field('Base branch'));
    await pick(/GitHub repository/, 'acme/api');
    expect(screen.queryByText('It is gone')).toBeNull();
    await press();
    screen.getByText('No such branch');
  });

  it('shows in a toast when it is about no field', async () => {
    refuse({ error: 'Leo has no Claude token' });
    await open();
    await fill();
    await press();
    expect(shownToast()?.text).toBe('Leo has no Claude token');
    expect(startButton().textContent).toBe('Start job');
    expect(location.pathname).toBe('/new');
  });
});

describe('the template', () => {
  it('brings its own inputs, steps and rounds, and keeps what both share', async () => {
    await open();
    await fill();
    await addPage();
    expect(document.querySelector(`.${enter}`)).toBeNull();
    template('Plan a project');
    expect(steps()).toEqual(['Data model', 'Draft', 'Your review', 'Create tickets']);
    expect(screen.queryByRole('textbox', { name: 'Linear ticket' })).toBeNull();
    expect(field('Max rounds').value).toBe('5');
    const arriving = [...document.querySelectorAll(`.${enter}`)].map((each) => each.textContent);
    expect(arriving).toHaveLength(2);
    expect(arriving[0]).toContain('Linear project');
    expect(arriving[1]).toBe('DraftYour reviewCreate tickets');
    expect(await reason()).toBe('Missing Linear project');
    template('Implement a feature');
    expect(field('Linear ticket').value).toBe('');
    expect(steps()).toContain('Data model');
  });

  it('takes what Leo was still looking for with it', async () => {
    await open();
    type('Linear ticket', 'LIN-482');
    template('Plan a project');
    await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
    template('Implement a feature');
    expect(field('Linear ticket').value).toBe('');
  });

  it('leaves the rounds that the owner chose', async () => {
    await open();
    type('Max rounds', '2');
    fireEvent.blur(field('Max rounds'));
    template('Plan a project');
    expect(field('Max rounds').value).toBe('2');
  });
});

it('has the inputs that take many after the others', async () => {
  await open();
  const names = [/^Choose GitHub repository/, /^Add Notion pages/];
  const [repository, pages] = names.map((name) => screen.getByRole('button', { name }));
  expect(TEMPLATE.inputs.map(({ name }) => name)).toEqual(['ticket', 'docs', 'repo']);
  expect(repository?.compareDocumentPosition(pages ?? document)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
});

it('can’t give a job what is in a service that is off', async () => {
  await open({ integrations: INTEGRATIONS });
  screen.getByText('Notion is switched off');
  expect(await reason()).toBe('Missing Linear ticket');
  await fill();
  expect(await reason()).toBeNull();
});

it('says how many jobs are ahead, and leads back to where the owner came from', async () => {
  ahead.mockResolvedValue(3);
  await open();
  screen.getByText('Queues behind 3');
  expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/?view=finished');
});

it('waits for Leo', async () => {
  await open({ integrations: null });
  screen.getByRole('heading', { name: 'New job' });
  expect(screen.queryByRole('form')).toBeNull();
});
