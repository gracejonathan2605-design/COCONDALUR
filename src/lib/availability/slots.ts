/** Moteur de calcul de créneaux (miroir de la fonction SQL get_available_slots). Africa/Douala = UTC+1 sans changement d'heure. */
const DOUALA_OFFSET_MIN = 60;

export type TimeRange = { start: Date; end: Date };
export type DayWindow = { start: string; end: string }; // "HH:MM" heure locale

export type SlotInput = {
  date: string; // YYYY-MM-DD (heure de Douala)
  durationMinutes: number;
  prepMinutes?: number;
  stepMinutes?: number;
  windows: DayWindow[];
  breaks?: DayWindow[];
  timeOff?: TimeRange[];
  busy?: TimeRange[];
  now?: Date;
};

export function localToDate(date: string, hhmm: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - DOUALA_OFFSET_MIN * 60_000);
}

export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

const overlaps = (a: TimeRange, b: TimeRange) => a.start < b.end && b.start < a.end;

export function computeSlots(input: SlotInput): TimeRange[] {
  const { date, durationMinutes, prepMinutes = 0, stepMinutes = 15, now = new Date() } = input;
  const slots: TimeRange[] = [];
  const breaks = (input.breaks ?? []).map((b) => ({ start: localToDate(date, b.start), end: localToDate(date, b.end) }));
  const blocked = [...breaks, ...(input.timeOff ?? [])];

  for (const w of input.windows) {
    const windowEnd = localToDate(date, w.end);
    for (let s = localToDate(date, w.start); ; s = new Date(s.getTime() + stepMinutes * 60_000)) {
      const e = new Date(s.getTime() + durationMinutes * 60_000);
      if (e > windowEnd) break;
      if (s <= now) continue;
      const withPrep = { start: s, end: new Date(e.getTime() + prepMinutes * 60_000) };
      if (blocked.some((b) => overlaps(b, { start: s, end: e }))) continue;
      if ((input.busy ?? []).some((b) => overlaps(b, withPrep))) continue;
      slots.push({ start: s, end: e });
    }
  }
  return slots;
}

export function formatSlotTime(d: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" }).format(d);
}
