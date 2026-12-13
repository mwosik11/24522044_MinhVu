const formatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** Formats a YYYY-MM-DD date without shifting it into the viewer's time zone. */
export function formatKickoff(isoDate: string): string {
  return formatter.format(new Date(`${isoDate}T00:00:00Z`))
}