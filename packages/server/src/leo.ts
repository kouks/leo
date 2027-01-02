import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

import { openDatabase } from '@leo/core/database';
import { createEventLog } from '@leo/core/eventLog';
import { loadTemplate } from '@leo/core/loadTemplate';
import { createSavedViews } from '@leo/core/savedViews';
import { createStepLibrary, seedSteps } from '@leo/core/stepLibrary';
import type { Template } from '@leo/core/template';

const ROOT = path.join(import.meta.dirname, '../../..');
const TEMPLATES = path.join(ROOT, 'templates');

/** The folder with everything Leo keeps. */
export const leoHome = (): string => process.env['LEO_HOME'] ?? path.join(homedir(), '.leo');

/** The built web UI. */
export const WEB_DIR = path.join(ROOT, 'packages/web/dist');

export const templateNames = (): readonly string[] =>
  readdirSync(TEMPLATES).map((file) => path.basename(file, '.yaml'));

export const readTemplate = (name: string): Template =>
  loadTemplate(readFileSync(path.join(TEMPLATES, `${name}.yaml`), 'utf8'));

/** A database file, or `:memory:`, with the event log, the owner's views and the built-in steps. */
export const openLeo = (file: string, now = () => new Date()) => {
  const db = openDatabase(file);
  const steps = createStepLibrary(db);
  seedSteps(steps, path.join(ROOT, 'steps'));
  return { db, log: createEventLog(db, now), steps, views: createSavedViews(db) };
};
