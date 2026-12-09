// Tracker dates are calendar days in YYYY-MM-DD format.
export function shiftTrackerDate(date: string, days: number): string {
  const day = new Date(date)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}
