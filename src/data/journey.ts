/**
 * Where the dove is on its route: the share of the wait that has passed,
 * from 0 (just sent) to 1 (landed). The waiting screen places the dove here.
 */
export function journeyProgress(sentAt: string, arrivesAt: string, now: Date = new Date()): number {
  const start = Date.parse(sentAt);
  const end = Date.parse(arrivesAt);
  if (!(end > start)) return 1;
  const p = (now.getTime() - start) / (end - start);
  return Math.min(1, Math.max(0, p));
}

/** Next 08:00 strictly after `from`, in the device's time zone. */
export function nextMorning(from: Date = new Date(), hour = 8): Date {
  const d = new Date(from);
  d.setHours(hour, 0, 0, 0);
  if (d.getTime() <= from.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

/** Short, kind wording for when a card lands, e.g. "tomorrow at 08:00". */
export function arrivalWords(arrivesAt: string, now: Date = new Date()): string {
  const at = new Date(arrivesAt);
  const time = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((day(at) - day(now)) / 86_400_000);
  if (diffDays === 0) return `today at ${time}`;
  if (diffDays === 1) return `tomorrow at ${time}`;
  return `${at.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })} at ${time}`;
}

/** Turns the sender's choice into the moment the card lands (ISO). */
export function resolveArrival(choice: import('./types').ArrivalChoice, now: Date = new Date()): string {
  switch (choice.kind) {
    case 'now':
      return now.toISOString();
    case 'tomorrowMorning':
      return nextMorning(now).toISOString();
    default:
      return choice.iso;
  }
}

/** "2 h 15 min", "4 min", or "less than a minute". */
export function timeLeftWords(arrivesAt: string, now: Date = new Date()): string {
  const m = Math.ceil((Date.parse(arrivesAt) - now.getTime()) / 60_000);
  if (m <= 1) return 'less than a minute';
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

export const clockTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
