import { style } from '@vanilla-extract/css';

import { job } from '@/jobs/JobRow/JobRow.css';
import { end, title as matrixTitle } from '@/jobs/StageMatrix/StageMatrix.css';

export const title = style([matrixTitle, job]);
export const jobs = style([end, job]);
