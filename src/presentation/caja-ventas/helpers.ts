import type { CajaVentasSnapshot } from "../../application/caja-ventas/dtos";
import type { PeriodNote, SubtabCode, WeekCode, WeekFilter } from "../../domain/caja-ventas/entities";
import { formatWeekDaysLabel, mondayOf, sundayOf } from "../../domain/caja-ventas/dateRange";

export function weekLabel(snapshot: CajaVentasSnapshot, week: WeekFilter): string {
  if (snapshot.rangeLabel) {
    return snapshot.rangeLabel;
  }
  if (week === "all") {
    return snapshot.month.allLabel;
  }
  return snapshot.weeks.find((item) => item.weekCode === week)?.label ?? week;
}

export function groupLabel(snapshot: CajaVentasSnapshot, week: WeekCode): string {
  return snapshot.weeks.find((item) => item.weekCode === week)?.groupLabel ?? week;
}

export function notesFor(snapshot: CajaVentasSnapshot, subtab: SubtabCode): PeriodNote[] {
  return snapshot.notes.filter((note) => note.subtab === subtab);
}

export function formatIsoDay(value: string | null): string {
  if (!value) {
    return "—";
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) {
    return value;
  }
  return `${match[3]}-${match[2]}`;
}

export function mondayGroupId(iso: string | null, fallback: string): string {
  return iso ? mondayOf(iso) : fallback;
}

export function mondayGroupTitle(weekStart: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
    return weekStart;
  }
  return formatWeekDaysLabel(weekStart, sundayOf(weekStart));
}

export function closerName(snapshot: CajaVentasSnapshot, codeOrLabel: string): string {
  const found = snapshot.closers.find(
    (closer) => closer.code === codeOrLabel || closer.displayName.toLowerCase() === codeOrLabel.toLowerCase(),
  );
  return found?.displayName ?? codeOrLabel;
}
