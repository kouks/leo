/** The time of day, as the owner's clock had it: "12:38". */
export const clock = (at: string): string =>
  new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** The same, with the day unless that is today: "4 Jan, 12:38". */
export const dayAndClock = (at: string, now: number): string => {
  const date = new Date(at);
  return date.toDateString() === new Date(now).toDateString()
    ? clock(at)
    : `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${clock(at)}`;
};
