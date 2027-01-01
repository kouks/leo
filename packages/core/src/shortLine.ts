const MAX_LENGTH = 160;

/** The first line of a text, cut if it is long. */
export const shortLine = (text: string): string => {
  const [line = ''] = text.trim().split('\n');
  return line.length > MAX_LENGTH ? `${line.slice(0, MAX_LENGTH).trimEnd()}…` : line;
};
