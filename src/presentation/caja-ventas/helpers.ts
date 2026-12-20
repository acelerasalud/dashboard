import type { CajaVentasSnapshot } from "../../application/caja-ventas/dtos";
import type { PeriodNote, SubtabCode, WeekCode, WeekFilter } from "../../domain/caja-ventas/entities";

export function weekLabel(snapshot: CajaVentasSnapshot, week: WeekFilter): string {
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

export function closerName(snapshot: CajaVentasSnapshot, codeOrLabel: string): string {
  const found = snapshot.closers.find(
    (closer) => closer.code === codeOrLabel || closer.displayName.toLowerCase() === codeOrLabel.toLowerCase(),
  );
  return found?.displayName ?? codeOrLabel;
}
