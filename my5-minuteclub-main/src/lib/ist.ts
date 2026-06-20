// IST = UTC+5:30. Returns YYYY-MM-DD string for the current IST date.
export function istToday(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + (5 * 60 + 30) * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function istYesterday(today: string): string {
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// Returns the 7 PM IST unlock timestamp (UTC ms) for the current IST date.
export function istUnlockTimeUtcMs(now: Date = new Date()): number {
  const date = istToday(now);
  // 7 PM IST = 13:30 UTC
  return Date.parse(`${date}T13:30:00Z`);
}
