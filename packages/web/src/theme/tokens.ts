/** The design's values, named by role. Styles take them from `Theme.css.ts`. */
export const TOKENS = {
  colour: {
    ground: '#FFFFFF',
    canvas: '#FAFBFA',
    shell: '#F1F4F1',
    /** What is under the pointer, on any ground. */
    hover: 'rgba(21, 25, 26, .05)',
    fill: '#F1F4F1',
    ink: '#15191A',
    /** A filled ink control under the pointer. */
    inkHover: '#2C3234',
    /** Text on ink. */
    onInk: '#FFFFFF',
    /** A control on ink: its border, and its ground under the pointer. */
    onInkLine: 'rgba(255, 255, 255, .28)',
    onInkHover: 'rgba(255, 255, 255, .12)',
    ink2: '#47504C',
    ink3: '#66706B',
    line: '#E4E9E5',
    line2: '#C7CEC9',
    /** From one step to the next. */
    edge: '#8D9692',
    go: '#1D6A48',
    goSoft: '#E3F0E8',
    /** The ring that spreads from a pulsing dot. */
    goGlow: 'rgba(29, 106, 72, .4)',
    wait: '#874800',
    waitLine: '#DB8600',
    waitSoft: '#FFEFD6',
    waitTint: '#FFFAF1',
    /** What is under the pointer on the tint. Chips stand out from it, unlike from `waitSoft`. */
    waitHover: '#FFF5E4',
    bad: '#B0271F',
    badSoft: '#FBE9E7',
  },
  font: {
    serif: "'Hedvig Letters Serif', 'Iowan Old Style', Georgia, serif",
    sans: "'Geist', system-ui, 'Segoe UI', sans-serif",
    mono: "'Geist Mono', ui-monospace, Menlo, monospace",
  },
  duration: { press: '120ms', exit: '160ms', enter: '260ms', move: '360ms' },
  /** Things arrive with `out` and leave with `in`. */
  ease: { out: 'cubic-bezier(.16, 1, .3, 1)', in: 'cubic-bezier(.4, 0, 1, 1)' },
  radius: { control: '8px', card: '12px' },
  shadow: {
    /** What slides in its track: a switch's thumb. */
    thumb: '0 1px 2px rgba(21, 25, 26, .3)',
    card: '0 1px 2px rgba(21, 25, 26, .04)',
    /** A card that is pointed out. */
    lit: '0 6px 16px -6px rgba(21, 25, 26, .25)',
    /** What floats over the page: a menu, a toast. */
    lift: '0 12px 32px -12px rgba(21, 25, 26, .24), 0 2px 6px rgba(21, 25, 26, .06)',
  },
} as const;
