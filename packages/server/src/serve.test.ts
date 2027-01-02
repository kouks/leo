import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import path from 'node:path';

import { createEventLog } from '@leo/core/eventLog';
import { jobState } from '@leo/core/jobState';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { HttpServer } from './http/httpServer';
import { openLeo } from './leo';
import { serve, startLeo } from './serve';

/** These tests start no agent. */
const ARGS = { isFake: false, hasDocker: false, keepFailedHours: 24 };

let folder = '';
let home = '';
const started: HttpServer[] = [];
const start = async (port = 0, isFake = false) => {
  const leo = await startLeo({ home, port, ...ARGS, isFake, complain: () => undefined });
  started.push(leo);
  return leo;
};

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
  home = path.join(folder, 'home');
  process.env['LEO_HOME'] = home;
});
afterEach(async () => {
  for (const leo of started.splice(0)) await leo.close();
  delete process.env['LEO_HOME'];
  rmSync(folder, { recursive: true });
});

/** What `leo serve` says when it cannot start. */
const complaintOf = async (port: number, hasDocker = false) => {
  const complaints: string[] = [];
  const print = () => undefined;
  const code = await serve(
    { port, ...ARGS, hasDocker },
    { print, complain: (line) => complaints.push(line) },
  );
  return { code, complaints };
};

describe('leo serve', () => {
  it('makes a data folder that only its owner can open', async () => {
    await start();
    expect(statSync(home).mode & 0o777).toBe(0o700);
  });

  it('keeps the database, which has tokens in it, from everybody else', async () => {
    mkdirSync(home);
    writeFileSync(path.join(home, 'leo.db'), '', { mode: 0o644 });
    await start();
    const modes = readdirSync(home)
      .filter((file) => file.startsWith('leo.db'))
      .map((file) => [file, statSync(path.join(home, file)).mode & 0o777]);
    expect(modes).toContainEqual(['leo.db', 0o600]);
    expect(modes.filter(([, mode]) => mode !== 0o600)).toEqual([]);
  });

  it('listens on this computer alone', async () => {
    const { port } = new URL((await start()).link);
    const outside = Object.values(networkInterfaces())
      .flatMap((addresses) => addresses ?? [])
      .find(({ family, internal }) => family === 'IPv4' && !internal);
    expect((await fetch(`http://127.0.0.1:${port}/`)).status).toBe(401);
    if (outside === undefined) return;
    await expect(fetch(`http://${outside.address}:${port}/`)).rejects.toThrow();
  });

  it('starts more made-up jobs, without a token for Claude', async () => {
    const { link } = await start(0, true);
    const { origin } = new URL(link);
    const { headers } = await fetch(link, { redirect: 'manual' });
    const response = await fetch(`${origin}/api/jobs`, {
      method: 'POST',
      headers: {
        origin,
        'content-type': 'application/json',
        cookie: headers.get('set-cookie')?.split(';')[0] ?? '',
      },
      body: JSON.stringify({
        template: 'implement-feature',
        inputs: { ticket: ['LIN-490'], repo: ['acme/api'] },
      }),
    });
    expect([response.status, await response.json()]).toEqual([201, { id: '12' }]);
  });

  /** Puts a job in the log that was cut off before its first step. */
  const leaveJob = (file: string) => {
    const before = openLeo(file);
    const step = before.steps.resolveStep({ id: 'spec', tag: 'latest' });
    before.log.append({
      jobId: '1',
      type: 'started',
      inputs: {},
      template: {
        name: 'one-step',
        title: 'One step',
        inputs: {},
        limits: { max_rounds: 1, step_timeout_min: 1 },
        steps: { spec: { use: step, next: { ok: 'done' } } },
      },
    });
    before.db.close();
  };

  it('carries on with the jobs that were running', async () => {
    await (await start()).close();
    started.length = 0;
    const file = path.join(home, 'leo.db');
    leaveJob(file);

    await start();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await started.pop()?.close();
    const { db } = openLeo(file);
    const job = jobState(createEventLog(db, () => new Date()).eventsOf('1'));
    db.close();
    expect(job).toMatchObject({ status: 'failed', reason: 'Job 1 has no repository' });
  });

  it('says when another Leo has the data folder', async () => {
    await start();
    expect(await complaintOf(0)).toEqual({
      code: 1,
      complaints: [`Another Leo is using ${home}.`],
    });
  });

  it('does not start with an API key around', async () => {
    process.env['ANTHROPIC_API_KEY'] = 'sk-ant-api03-key';
    try {
      const { code, complaints } = await complaintOf(0);
      expect(code).toBe(1);
      expect(complaints).toEqual([expect.stringMatching(/^ANTHROPIC_API_KEY is set/)]);
    } finally {
      delete process.env['ANTHROPIC_API_KEY'];
    }
  });

  it('does not start without Docker, unless told to do without', async () => {
    process.env['DOCKER_HOST'] = 'unix:///nowhere/docker.sock';
    try {
      const { code, complaints } = await complaintOf(0, true);
      expect(code).toBe(1);
      expect(complaints).toEqual([expect.stringMatching(/cannot reach it\..* --no-docker /)]);
      await start();
    } finally {
      delete process.env['DOCKER_HOST'];
    }
  });

  it('does not go on in Docker with a job that began without it', async () => {
    mkdirSync(path.join(home, 'jobs/1/work'), { recursive: true });
    leaveJob(path.join(home, 'leo.db'));
    expect(await complaintOf(0, true)).toEqual({
      code: 1,
      complaints: ['Job 1 was started without Docker. Finish or stop it with --no-docker first.'],
    });
  });

  it('says when the port is taken, and lets go of the data folder', async () => {
    const port = Number(new URL((await start()).link).port);
    home = process.env['LEO_HOME'] = path.join(folder, 'other');
    expect(await complaintOf(port)).toEqual({
      code: 1,
      complaints: [`Port ${port} is taken. Pass another one with --port.`],
    });
    await start();
  });
});
