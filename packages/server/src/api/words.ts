import { z } from 'zod';

/** What the owner types: an answer, a note or a message. */
export const WORDS = z.string().trim().max(10_000);
