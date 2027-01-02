import { globalStyle, style } from '@vanilla-extract/css';

export const root = style({ display: 'flex', flex: '1 1 180px', gap: 4, minWidth: 0 });
globalStyle(`${root} > div:first-of-type`, { flex: 1 });

/** Level with the control, under the height of a label. */
export const remove = style({ paddingTop: 23 });
