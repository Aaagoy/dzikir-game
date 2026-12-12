const WIB_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar date ("YYYY-MM-DD") of an instant in WIB (Asia/Jakarta, UTC+7). */
export function toWibDate(date: Date): string {
  const parts = Object.fromEntries(WIB_FORMAT.formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Adds (or subtracts) whole days to a "YYYY-MM-DD" date. */
export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
