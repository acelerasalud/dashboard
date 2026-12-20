import type { ContentCalendarItem, ContentCalendarSummary } from "./entities";

export type CoverageTone = "green" | "amber" | "red";

export type RecordingForecast = {
  readonly coverageUntil: string | null;
  readonly continuousDaysCovered: number;
  readonly firstMissingReelDate: string | null;
  readonly daysUntilFirstGap: number | null;
  readonly lastReadyReelDate: string | null;
  readonly reelsToRecordNext30d: number;
  readonly carouselsPendingReview: number;
  readonly coverageTone: CoverageTone;
  readonly gapTone: CoverageTone;
  readonly actionTone: CoverageTone;
  readonly nextGaps: readonly ContentCalendarItem[];
  readonly coverageAnswer: string;
  readonly gapAnswer: string;
  readonly actionAnswer: string;
};

export function coverageToneFromDays(daysUntilFirstGap: number | null, firstMissingReelDate: string | null): CoverageTone {
  if (!firstMissingReelDate || daysUntilFirstGap === null) {
    return "green";
  }
  if (daysUntilFirstGap <= 7) return "red";
  if (daysUntilFirstGap <= 14) return "amber";
  return "green";
}

export function upcomingMissingReels(
  items: readonly ContentCalendarItem[],
  referenceDate: string,
): readonly ContentCalendarItem[] {
  return items
    .filter(
      (item) =>
        item.contentType === "reel" &&
        item.status === "pendiente_grabar" &&
        Boolean(item.plannedDate) &&
        (item.plannedDate as string) >= referenceDate,
    )
    .slice()
    .sort((left, right) => {
      const dateCmp = (left.plannedDate ?? "").localeCompare(right.plannedDate ?? "");
      return dateCmp !== 0 ? dateCmp : left.title.localeCompare(right.title, "es");
    });
}

export function formatForecastDay(value: string | null): string {
  if (!value) return "sin fecha";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function buildRecordingForecast(
  summary: ContentCalendarSummary,
  items: readonly ContentCalendarItem[],
  gapLimit = 8,
): RecordingForecast {
  const nextGaps = upcomingMissingReels(items, summary.referenceDate).slice(0, gapLimit);
  const coverageTone = coverageToneFromDays(summary.daysUntilFirstGap, summary.firstMissingReelDate);
  const gapTone = coverageTone;
  const actionTone: CoverageTone =
    summary.reelsToRecordNext30d > 0 || summary.carouselsPendingReview > 0
      ? summary.reelsToRecordNext30d >= 5 || (summary.daysUntilFirstGap !== null && summary.daysUntilFirstGap <= 7)
        ? "red"
        : "amber"
      : "green";

  const coverageAnswer = summary.continuousCoverageUntil
    ? `Hay material grabado sin huecos hasta el ${formatForecastDay(summary.continuousCoverageUntil)} (${summary.continuousDaysCovered} días).`
    : "No hay una racha continua de reels listos a partir de hoy.";

  const gapAnswer = summary.firstMissingReelDate
    ? `El primer hueco es el ${formatForecastDay(summary.firstMissingReelDate)}${
        summary.daysUntilFirstGap !== null ? ` (en ${summary.daysUntilFirstGap} días)` : ""
      }. El último reel listo está previsto el ${formatForecastDay(summary.lastReadyReelDate)}. Hay ${summary.reelsToRecordNext30d} reels por grabar en los próximos 30 días.`
    : `No hay huecos de grabación a la vista. El último reel listo está previsto el ${formatForecastDay(summary.lastReadyReelDate)}.`;

  const actionAnswer =
    nextGaps.length === 0 && summary.carouselsPendingReview === 0
      ? "No hay huecos de reel ni carruseles pendientes de revisión ahora mismo."
      : `Graba o revisa ahora ${nextGaps.length} hueco${nextGaps.length === 1 ? "" : "s"} de Falta material${
          summary.carouselsPendingReview > 0
            ? ` y ${summary.carouselsPendingReview} carrusel${summary.carouselsPendingReview === 1 ? "" : "es"} en revisión`
            : ""
        }.`;

  return {
    coverageUntil: summary.continuousCoverageUntil,
    continuousDaysCovered: summary.continuousDaysCovered,
    firstMissingReelDate: summary.firstMissingReelDate,
    daysUntilFirstGap: summary.daysUntilFirstGap,
    lastReadyReelDate: summary.lastReadyReelDate,
    reelsToRecordNext30d: summary.reelsToRecordNext30d,
    carouselsPendingReview: summary.carouselsPendingReview,
    coverageTone,
    gapTone,
    actionTone,
    nextGaps,
    coverageAnswer,
    gapAnswer,
    actionAnswer,
  };
}

export type CalendarDayCell = {
  readonly date: string;
  readonly inMonth: boolean;
  readonly items: readonly ContentCalendarItem[];
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function monthKeyFromIso(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yearRaw, monthRaw] = monthKey.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
}

export function formatMonthLabelEs(monthKey: string): string {
  const [yearRaw, monthRaw] = monthKey.split("-");
  const date = new Date(Date.UTC(Number(yearRaw), Number(monthRaw) - 1, 1));
  const label = date.toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function isoFromUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Cuadrícula L–D que cubre el mes, incluyendo días de meses vecinos. */
export function buildCalendarMonth(
  monthKey: string,
  items: readonly ContentCalendarItem[],
): readonly CalendarDayCell[] {
  const [yearRaw, monthRaw] = monthKey.split("-");
  const year = Number(yearRaw);
  const monthIndex = Number(monthRaw) - 1;
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const mondayOffset = (first.getUTCDay() + 6) % 7;
  const start = new Date(Date.UTC(year, monthIndex, 1 - mondayOffset));
  const byDate = new Map<string, ContentCalendarItem[]>();
  for (const item of items) {
    if (!item.plannedDate) continue;
    const bucket = byDate.get(item.plannedDate) ?? [];
    bucket.push(item);
    byDate.set(item.plannedDate, bucket);
  }

  const cells: CalendarDayCell[] = [];
  for (let index = 0; index < 42; index += 1) {
    const current = new Date(start.getTime() + index * 86_400_000);
    const date = isoFromUtc(current);
    cells.push({
      date,
      inMonth: current.getUTCMonth() === monthIndex,
      items: (byDate.get(date) ?? []).slice().sort((left, right) => left.title.localeCompare(right.title, "es")),
    });
  }
  return cells;
}
