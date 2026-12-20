import { addDays, isIsoDate } from "../caja-ventas/dateRange";
import type { ClientWeeklyMetrics, WeekDateRange, WeekRangePreset } from "./entities";

export function latestWeekStart(weeks: readonly ClientWeeklyMetrics[]): string | null {
  if (weeks.length === 0) {
    return null;
  }
  return weeks.reduce((latest, week) => (week.weekStart > latest ? week.weekStart : latest), weeks[0].weekStart);
}

export function rangeForPreset(
  preset: WeekRangePreset,
  weeks: readonly ClientWeeklyMetrics[],
  custom: WeekDateRange = { start: null, end: null },
): WeekDateRange {
  if (preset === "all") {
    return { start: null, end: null };
  }
  if (preset === "custom") {
    return custom;
  }
  const latest = latestWeekStart(weeks);
  if (!latest) {
    return { start: null, end: null };
  }
  const span = preset === "last4" ? 21 : 49;
  return { start: addDays(latest, -span), end: latest };
}

export function isWeekInRange(weekStart: string, range: WeekDateRange): boolean {
  if (range.start && weekStart < range.start) {
    return false;
  }
  if (range.end && weekStart > range.end) {
    return false;
  }
  return true;
}

export function filterWeeksByRange(
  weeks: readonly ClientWeeklyMetrics[],
  range: WeekDateRange,
): ClientWeeklyMetrics[] {
  return weeks
    .filter((week) => isWeekInRange(week.weekStart, range))
    .slice()
    .sort((left, right) => (left.weekStart < right.weekStart ? 1 : left.weekStart > right.weekStart ? -1 : 0));
}

export { filterMonthsByRange, isMonthInRange } from "./clientSheet";

export function isValidOptionalRange(start: string | null, end: string | null): boolean {
  if (start && !isIsoDate(start)) return false;
  if (end && !isIsoDate(end)) return false;
  if (start && end && start > end) return false;
  return true;
}
