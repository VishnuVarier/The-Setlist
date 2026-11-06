// Format a stored date without shifting its calendar day across time zones.
export function formatDate(value) {
  if (!value) return 'No date';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

// Turn a stored date into day-first text: "2026-11-21" -> "21-11-2026" ('' when empty).
export function dateToDayFirst(value) {
  if (!value) return '';
  const [year, month, day] = String(value).slice(0, 10).split('-');
  return `${day}-${month}-${year}`;
}

// Turn day-first text into YYYY-MM-DD: "21-11-2026" -> "2026-11-21"; null if it is not a real date.
export function dayFirstToDate(text) {
  const match = String(text)
    .trim()
    .match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (!match) return null;
  const day = match[1].padStart(2, '0');
  const month = match[2].padStart(2, '0');
  const date = `${match[3]}-${month}-${day}`;
  // Dates like 31-02-2026 roll over to March, so they do not come back the same.
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  return date;
}
