// German date formatting from the API's local date strings. Spec: §7.5
type When = { all_day: boolean; start_local: string; end_local?: string | null; timezone: string };

// Local strings carry no offset: read them as UTC and format in UTC, so the
// server's own time zone never shifts them.
const asUtc = (local: string) => new Date(local.length === 10 ? `${local}T00:00Z` : `${local}Z`);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('de-DE', { ...o, timeZone: 'UTC' });
const long = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
const weekday = fmt({ weekday: 'short' });

export function day(local: string): string {
  const d = asUtc(local);
  return `${weekday.format(d).replace(/\.?$/, '.')}, ${long.format(d)}`;
}

export function dateLine(e: When, instanceZone: string): string {
  const startDay = e.start_local.slice(0, 10);
  const endDay = e.end_local?.slice(0, 10);
  if (e.all_day) {
    return !endDay || endDay === startDay ? `${day(startDay)}, ganztägig` : `${day(startDay)} – ${day(endDay)}`;
  }
  const t = e.start_local.slice(11);
  let line = `${day(startDay)}, ${t}`;
  if (!e.end_local) line += ' Uhr';
  else if (endDay === startDay) line += `–${e.end_local.slice(11)} Uhr`;
  else line += ` Uhr – ${day(endDay!)}, ${e.end_local.slice(11)} Uhr`;
  return e.timezone === instanceZone ? line : `${line} (${e.timezone})`;
}

export function badge(local: string) {
  const d = asUtc(local);
  return {
    day: String(d.getUTCDate()),
    month: fmt({ month: 'short' }).format(d).replace('.', ''),
    weekday: weekday.format(d).replace('.', ''),
  };
}

export function instantDay(timestamp: string, zone: string): string {
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeZone: zone }).format(new Date(timestamp));
}

export function instantTime(timestamp: string, zone: string): string {
  const text = new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeStyle: 'short', timeZone: zone }).format(new Date(timestamp));
  return `${text} Uhr`;
}
