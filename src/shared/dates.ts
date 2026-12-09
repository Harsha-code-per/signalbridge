const indiaTimeZone = 'Asia/Kolkata';

const indiaDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: indiaTimeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The civil date in India, which anchors relative dates in forwarded text. */
export function indiaDate(time: number): string {
  const parts = Object.fromEntries(
    indiaDateFormat.formatToParts(time).map(({ type, value }) => [type, value]),
  );
  return `${parts['year']}-${parts['month']}-${parts['day']}`;
}

/** Format an official CAP timestamp consistently in the viewer and the briefing. */
export function formatIndiaTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: indiaTimeZone,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(iso));
}

/** Label a historical replay independently of the year in which it is viewed. */
export function formatReplayTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: indiaTimeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(iso));
}
