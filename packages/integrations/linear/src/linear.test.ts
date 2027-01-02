import { describe, expect, it } from 'vitest';

import { comment, setStatus } from './actions';
import { linear } from './linear';
import { CONTEXT, standInLinear, TICKET, WITH_TEAM } from './linearFixture';
import { readTicket, search } from './tools';

describe('the check', () => {
  it('passes with a key that works, and a team that is there', async () => {
    standInLinear({ teams: { nodes: [] } }, { teams: { nodes: [{ key: 'LIN' }] } });
    await linear.check?.(CONTEXT);
    await linear.check?.(WITH_TEAM);
  });

  it('names a team that is not there', async () => {
    standInLinear({ teams: { nodes: [] } });
    await expect(linear.check?.(WITH_TEAM)).rejects.toThrow('no team with the key "lin"');
  });

  it('says when the key is wrong', async () => {
    // What Linear answered to a made-up key.
    const error = {
      message: 'Authentication required, not authenticated',
      extensions: {
        type: 'authentication error',
        code: 'AUTHENTICATION_ERROR',
        statusCode: 401,
        userPresentableMessage: 'You need to authenticate to access this operation.',
      },
    };
    standInLinear(Response.json({ errors: [error] }, { status: 401 }));
    await expect(linear.check?.(CONTEXT)).rejects.toThrow('Linear does not accept the API key');
  });

  it("gives Linear's own words for the rest, or the status when it has none", async () => {
    const extensions = { code: 'RATELIMITED', userPresentableMessage: 'Too many requests.' };
    standInLinear(
      Response.json({ data: null, errors: [{ message: 'limit', extensions }] }, { status: 400 }),
      Response.json({ errors: [{ message: 'Bad query' }] }, { status: 400 }),
      new Response('<h1>Bad gateway</h1>', { status: 502 }),
    );
    await expect(linear.check?.(CONTEXT)).rejects.toThrow(/^Linear: Too many requests.$/);
    await expect(linear.check?.(CONTEXT)).rejects.toThrow(/^Linear: Bad query$/);
    await expect(linear.check?.(CONTEXT)).rejects.toThrow(/^Linear failed to answer \(502\)$/);
  });
});

describe('the tools', () => {
  it('search the tickets', async () => {
    const calls = standInLinear({ searchIssues: { nodes: [TICKET, TICKET] } });
    const line = 'LIN-482 Export rows as CSV (In Progress)';
    expect(await search.run({ query: 'csv' }, CONTEXT)).toBe(`${line}\n${line}`);
    expect(calls[0]?.variables).toEqual({ term: 'csv' });
  });

  it('read one', async () => {
    standInLinear({ issues: { nodes: [TICKET] } }, { issues: { nodes: [] } });
    const text = await readTicket.run({ ticket: 'LIN-482' }, CONTEXT);
    expect(text).toMatch(/^# LIN-482 Export rows as CSV\n\n- Status: In Progress\n/);
    await expect(readTicket.run({ ticket: 'LIN-1' }, CONTEXT)).rejects.toThrow('no ticket "LIN-1"');
  });
});

describe('a comment', () => {
  const text = { ticket: 'lin-482', body: 'Done.' };

  it('is made with the ID of its write', async () => {
    const calls = standInLinear({ comments: { nodes: [] } }, { commentCreate: { success: true } });
    expect(await comment.run(text, CONTEXT)).toBe('ok');
    expect(calls.map(({ variables }) => variables)).toEqual([
      { id: CONTEXT.key },
      { input: { id: CONTEXT.key, issueId: 'LIN-482', body: 'Done.' } },
    ]);
  });

  it('is not made again', async () => {
    const calls = standInLinear({ comments: { nodes: [{ id: CONTEXT.key }] } });
    expect(await comment.run(text, CONTEXT)).toBe('ok');
    expect(calls).toHaveLength(1);
  });

  it('needs a ticket, and that Linear takes it', async () => {
    standInLinear({ comments: { nodes: [] } }, { commentCreate: { success: false } });
    await expect(comment.run({ ...text, ticket: 'it' }, CONTEXT)).rejects.toThrow('"it" is not');
    await expect(comment.run(text, CONTEXT)).rejects.toThrow('success');
  });
});

describe('a status', () => {
  const states = { nodes: ['Todo', 'In Progress'].map((name) => ({ id: `id of ${name}`, name })) };
  const asked = (now: string) => ({
    issues: {
      nodes: [{ id: 'issue', state: { id: `id of ${now}` }, team: { key: 'LIN', states } }],
    },
  });
  const wanted = { ticket: 'LIN-482', status: ' in progress' };

  it('is set by its name', async () => {
    const calls = standInLinear(asked('Todo'), { issueUpdate: { success: true } });
    expect(await setStatus.run(wanted, CONTEXT)).toBe('ok');
    expect(calls[1]?.variables).toEqual({ ticket: 'issue', status: 'id of In Progress' });
  });

  it('is left when the ticket has it', async () => {
    const calls = standInLinear(asked('In Progress'));
    expect(await setStatus.run(wanted, CONTEXT)).toBe('ok');
    expect(calls).toHaveLength(1);
  });

  it('is one that the team has, of a ticket that is there', async () => {
    standInLinear(asked('Todo'), { issues: { nodes: [] } });
    await expect(setStatus.run({ ...wanted, status: 'Gone' }, CONTEXT)).rejects.toThrow(
      'Team LIN has no status "Gone". It has: Todo, In Progress',
    );
    await expect(setStatus.run(wanted, CONTEXT)).rejects.toThrow('no ticket "LIN-482"');
  });
});
