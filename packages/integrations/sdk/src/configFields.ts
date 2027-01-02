import { z } from 'zod';

const FIELD = z.string('Fill this in').trim().min(1, 'Fill this in');

/** A setting: a default team. */
export const text = (title: string) => FIELD.meta({ title });

/** A setting that Leo takes and never shows again: a token. */
export const secret = (title: string) => FIELD.meta({ title, format: 'password' });
