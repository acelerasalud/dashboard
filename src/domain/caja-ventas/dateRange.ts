export type IsoDate = string;

export type DateRange = {
  readonly start: IsoDate;
  readonly end: IsoDate;
};

export type MonthWeekPreset = {
  readonly index: number;
  readonly start: IsoDate;
  readonly end: IsoDate;
  readonly label: string;
};

export const WEEKDAY_LABELS_MON_SUN = ["L", "M", "X", "J", "V", "S", "D"] as const;

const MONTH_SHORT_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"] as const;
const MONTH_LONG_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type CalendarDay = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
};

export function parseIsoDate(value: string): CalendarDay | null {
  const match = ISO_DATE.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

export function isIsoDate(value: string): boolean {
  return parseIsoDate(value) !== null;
}

export function toIsoDate(year: number, month: number, day: number): IsoDate {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function compareIsoDates(left: IsoDate, right: IsoDate): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const parsed = parseIsoDate(iso);
  if (!parsed) {
    throw new Error(`Fecha inválida: ${iso}`);
  }
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + days));
  return toIsoDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

/** 0 = lunes … 6 = domingo. */
export function weekdayMonday0(iso: IsoDate): number {
  const parsed = parseIsoDate(iso);
  if (!parsed) {
    throw new Error(`Fecha inválida: ${iso}`);
  }
  const sunday0 = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
  return (sunday0 + 6) % 7;
}

export function mondayOf(iso: IsoDate): IsoDate {
  return addDays(iso, -weekdayMonday0(iso));
}

export function sundayOf(iso: IsoDate): IsoDate {
  return addDays(mondayOf(iso), 6);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthStart(year: number, month: number): IsoDate {
  return toIsoDate(year, month, 1);
}

export function monthEnd(year: number, month: number): IsoDate {
  return toIsoDate(year, month, daysInMonth(year, month));
}

export function monthKeyOf(iso: IsoDate): string {
  return iso.slice(0, 7);
}

export function monthKeysOverlapping(range: DateRange): string[] {
  const start = parseIsoDate(range.start);
  const end = parseIsoDate(range.end);
  if (!start || !end) {
    return [];
  }
  const keys: string[] = [];
  let year = start.year;
  let month = start.month;
  while (year < end.year || (year === end.year && month <= end.month)) {
    keys.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return keys;
}

export function isValidDateRange(start: string, end: string): boolean {
  return isIsoDate(start) && isIsoDate(end) && start <= end;
}

export function normalizeDateRange(start: IsoDate, end: IsoDate): DateRange {
  return start <= end ? { start, end } : { start: end, end: start };
}

export function isDateInRange(iso: IsoDate, range: DateRange): boolean {
  return iso >= range.start && iso <= range.end;
}

export function isFullCalendarMonth(range: DateRange): boolean {
  const start = parseIsoDate(range.start);
  const end = parseIsoDate(range.end);
  if (!start || !end) {
    return false;
  }
  return start.year === end.year && start.month === end.month && start.day === 1 && end.day === daysInMonth(end.year, end.month);
}

export function fullMonthRange(year: number, month: number): DateRange {
  return { start: monthStart(year, month), end: monthEnd(year, month) };
}

export function defaultDateRange(todayIso: IsoDate, latestMonthKey?: string | null): DateRange {
  if (latestMonthKey && /^\d{4}-\d{2}$/.test(latestMonthKey)) {
    const year = Number(latestMonthKey.slice(0, 4));
    const month = Number(latestMonthKey.slice(5, 7));
    return fullMonthRange(year, month);
  }
  const today = parseIsoDate(todayIso);
  if (!today) {
    return fullMonthRange(2026, 12);
  }
  return fullMonthRange(today.year, today.month);
}

function padDay(day: number): string {
  return String(day).padStart(2, "0");
}

function shortMonth(month: number): string {
  return MONTH_SHORT_ES[month - 1] ?? "";
}

export function formatMonthTitle(year: number, month: number): string {
  return `${MONTH_LONG_ES[month - 1] ?? ""} ${year}`;
}

export function formatDayMonth(iso: IsoDate): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) {
    return iso;
  }
  return `${padDay(parsed.day)} ${shortMonth(parsed.month)}`;
}

export function formatWeekDaysLabel(start: IsoDate, end: IsoDate): string {
  const from = parseIsoDate(start);
  const to = parseIsoDate(end);
  if (!from || !to) {
    return `${start}–${end}`;
  }
  if (from.month === to.month && from.year === to.year) {
    if (from.day === to.day) {
      return `${from.day} ${shortMonth(from.month)}`;
    }
    return `${from.day}–${to.day} ${shortMonth(from.month)}`;
  }
  return `${from.day} ${shortMonth(from.month)}–${to.day} ${shortMonth(to.month)}`;
}

export function formatRangeLabel(range: DateRange): string {
  if (isFullCalendarMonth(range)) {
    const start = parseIsoDate(range.start);
    if (start) {
      return formatMonthTitle(start.year, start.month);
    }
  }
  const start = parseIsoDate(range.start);
  const end = parseIsoDate(range.end);
  if (!start || !end) {
    return `${range.start} – ${range.end}`;
  }
  if (start.year === end.year) {
    return `${padDay(start.day)} ${shortMonth(start.month)} – ${padDay(end.day)} ${shortMonth(end.month)} ${end.year}`;
  }
  return `${padDay(start.day)} ${shortMonth(start.month)} ${start.year} – ${padDay(end.day)} ${shortMonth(end.month)} ${end.year}`;
}

/**
 * Semanas Lunes–Domingo recortadas al mes visible.
 * Un mes puede tener 4, 5 o 6 cortes (p. ej. noviembre 2026 empieza en domingo).
 */
export function weeksOfMonth(year: number, month: number): MonthWeekPreset[] {
  const start = monthStart(year, month);
  const end = monthEnd(year, month);
  const weeks: MonthWeekPreset[] = [];
  let cursor = start;
  let index = 1;
  while (cursor <= end) {
    const weekSunday = sundayOf(cursor);
    const weekEnd = weekSunday < end ? weekSunday : end;
    weeks.push({
      index,
      start: cursor,
      end: weekEnd,
      label: `Semana ${index} (${formatWeekDaysLabel(cursor, weekEnd)})`,
    });
    cursor = addDays(weekEnd, 1);
    index += 1;
  }
  return weeks;
}

export type CalendarCell = {
  readonly iso: IsoDate;
  readonly day: number;
  readonly inMonth: boolean;
};

/** Rejilla de 6×7 empezando en lunes, incluyendo días de meses adyacentes. */
export function calendarGrid(year: number, month: number): CalendarCell[] {
  const first = monthStart(year, month);
  const gridStart = mondayOf(first);
  const cells: CalendarCell[] = [];
  for (let index = 0; index < 42; index += 1) {
    const iso = addDays(gridStart, index);
    const parsed = parseIsoDate(iso);
    cells.push({
      iso,
      day: parsed?.day ?? 0,
      inMonth: parsed?.year === year && parsed.month === month,
    });
  }
  return cells;
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const utc = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1 };
}

export function todayIsoUtc(now = new Date()): IsoDate {
  return toIsoDate(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
}
