import { describe, expect, it } from "vitest";
import type { ContentCalendarItem, ContentCalendarSummary } from "../../src/domain/contenido/entities";
import {
  buildCalendarMonth,
  buildRecordingForecast,
  coverageToneFromDays,
  upcomingMissingReels,
} from "../../src/domain/contenido/forecast";
import { calendarChipKind, calendarChipLabel } from "../../src/domain/contenido/labels";

const summary: ContentCalendarSummary = {
  referenceDate: "2026-12-20",
  totalItemsLoaded: 163,
  upcomingItemsTotal: 141,
  futureReelsTotal: 116,
  futureReelsReady: 22,
  futureReelsScheduled: 6,
  futureReelsInEditor: 16,
  futureReelsMissing: 94,
  carouselsPendingReview: 14,
  upcomingStoriesTotal: 6,
  continuousCoverageUntil: "2026-12-30",
  continuousDaysCovered: 11,
  firstMissingReelDate: "2026-12-31",
  daysUntilFirstGap: 11,
  lastReadyReelDate: "2027-02-11",
  reelsToRecordNext30d: 7,
  countsByType: { reel: 116, carrusel: 19, historia: 6 },
  countsByStatus: { pendiente_grabar: 94 },
  lastSyncedAt: "2026-12-20T22:15:38.000Z",
};

function item(overrides: Partial<ContentCalendarItem> & Pick<ContentCalendarItem, "id" | "title">): ContentCalendarItem {
  return {
    notionPageId: overrides.id,
    contentType: "reel",
    status: "pendiente_grabar",
    notionStatusRaw: "Falta material",
    plannedDate: "2026-12-31",
    notionUrl: "https://notion.so/example",
    hasEditedVideo: false,
    hasCover: false,
    videoUrl: null,
    coverUrl: null,
    instagramUrl: null,
    notes: null,
    syncedAt: "2026-12-20T22:15:38.000Z",
    ...overrides,
  };
}

const items: ContentCalendarItem[] = [
  item({ id: "r1", title: "N4 (64)", plannedDate: "2026-12-31" }),
  item({ id: "r2", title: "N1 (110)", plannedDate: "2027-01-02" }),
  item({ id: "r0", title: "Hueco pasado", plannedDate: "2026-12-10" }),
  item({ id: "ready", title: "N2 (50)", status: "programado", plannedDate: "2026-12-22" }),
  item({
    id: "c1",
    title: "Testimonio · Silvia Arosa",
    contentType: "carrusel",
    status: "pendiente_revision",
    plannedDate: "2026-12-21",
  }),
];

describe("previsión de calendario de contenido", () => {
  it("responde las tres preguntas de grabación con las cifras del resumen", () => {
    const forecast = buildRecordingForecast(summary, items);
    expect(forecast.coverageUntil).toBe("2026-12-30");
    expect(forecast.continuousDaysCovered).toBe(11);
    expect(forecast.coverageAnswer).toContain("30/12/2026");
    expect(forecast.coverageAnswer).toContain("11 días");
    expect(forecast.firstMissingReelDate).toBe("2026-12-31");
    expect(forecast.lastReadyReelDate).toBe("2027-02-11");
    expect(forecast.reelsToRecordNext30d).toBe(7);
    expect(forecast.gapAnswer).toContain("31/12/2026");
    expect(forecast.gapAnswer).toContain("11 días");
    expect(forecast.carouselsPendingReview).toBe(14);
    expect(forecast.actionAnswer).toContain("14 carruseles");
    expect(forecast.coverageTone).toBe("amber");
    expect(forecast.nextGaps.map((gap) => gap.title)).toEqual(["N4 (64)", "N1 (110)"]);
  });

  it("marca semáforo rojo cuando el hueco está a 7 días o menos", () => {
    expect(coverageToneFromDays(11, "2026-12-31")).toBe("amber");
    expect(coverageToneFromDays(7, "2026-12-27")).toBe("red");
    expect(coverageToneFromDays(20, "2027-01-09")).toBe("green");
    expect(coverageToneFromDays(null, null)).toBe("green");
  });

  it("lista solo reels futuros en Falta material, ordenados por fecha", () => {
    expect(upcomingMissingReels(items, "2026-12-20").map((row) => row.id)).toEqual(["r1", "r2"]);
  });

  it("pinta chips de estado con las etiquetas de dirección", () => {
    expect(calendarChipKind("programado")).toBe("programado");
    expect(calendarChipKind("editado")).toBe("enviado_editor");
    expect(calendarChipKind("pendiente_grabar")).toBe("falta_material");
    expect(calendarChipKind("pendiente_revision")).toBe("pendiente_revision");
    expect(calendarChipLabel("editado")).toBe("Enviado editor");
    expect(calendarChipLabel("pendiente_grabar")).toBe("Falta material");
  });

  it("construye una cuadrícula mensual L–D con las piezas del día", () => {
    const cells = buildCalendarMonth("2026-12", items);
    expect(cells).toHaveLength(42);
    expect(cells[0]?.date).toBe("2026-11-30");
    const day = cells.find((cell) => cell.date === "2026-12-31");
    expect(day?.inMonth).toBe(true);
    expect(day?.items.map((row) => row.title)).toEqual(["N4 (64)"]);
  });
});
