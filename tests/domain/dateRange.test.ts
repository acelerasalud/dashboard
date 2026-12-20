import { describe, expect, it } from "vitest";
import {
  calendarGrid,
  defaultDateRange,
  formatRangeLabel,
  fullMonthRange,
  isFullCalendarMonth,
  isValidDateRange,
  mondayOf,
  normalizeDateRange,
  sundayOf,
  weekdayMonday0,
  weeksOfMonth,
} from "../../src/domain/caja-ventas/dateRange";

describe("calendario Lunes–Domingo y rangos libres", () => {
  it("genera las semanas de diciembre 2026 recortadas al mes", () => {
    expect(weekdayMonday0("2026-12-01")).toBe(1);
    const weeks = weeksOfMonth(2026, 12);
    expect(weeks.map((week) => week.label)).toEqual([
      "Semana 1 (1–6 dic)",
      "Semana 2 (7–13 dic)",
      "Semana 3 (14–20 dic)",
      "Semana 4 (21–27 dic)",
      "Semana 5 (28–31 dic)",
    ]);
    expect(weeks[0]).toMatchObject({ start: "2026-12-01", end: "2026-12-06" });
    expect(weeks[4]).toMatchObject({ start: "2026-12-28", end: "2026-12-31" });
  });

  it("genera las semanas de noviembre 2026, incluido el domingo inicial y el lunes final", () => {
    expect(weekdayMonday0("2026-11-01")).toBe(6);
    const weeks = weeksOfMonth(2026, 11);
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toMatchObject({ start: "2026-11-01", end: "2026-11-01", label: "Semana 1 (1 nov)" });
    expect(weeks[1]).toMatchObject({ start: "2026-11-02", end: "2026-11-08", label: "Semana 2 (2–8 nov)" });
    expect(weeks[5]).toMatchObject({ start: "2026-11-30", end: "2026-11-30", label: "Semana 6 (30 nov)" });
  });

  it("valida rangos libres y normaliza el orden de las fechas", () => {
    expect(isValidDateRange("2026-12-01", "2026-12-20")).toBe(true);
    expect(isValidDateRange("2026-12-20", "2026-12-01")).toBe(false);
    expect(isValidDateRange("2026-13-01", "2026-12-20")).toBe(false);
    expect(isValidDateRange("diciembre", "2026-12-20")).toBe(false);
    expect(normalizeDateRange("2026-12-20", "2026-12-01")).toEqual({
      start: "2026-12-01",
      end: "2026-12-20",
    });
  });

  it("etiqueta un mes completo y un rango libre", () => {
    expect(formatRangeLabel(fullMonthRange(2026, 11))).toBe("Noviembre 2026");
    expect(formatRangeLabel({ start: "2026-12-01", end: "2026-12-20" })).toBe("01 dic – 20 dic 2026");
    expect(isFullCalendarMonth({ start: "2026-12-01", end: "2026-12-31" })).toBe(true);
    expect(isFullCalendarMonth({ start: "2026-12-01", end: "2026-12-20" })).toBe(false);
  });

  it("ancla cada fecha a su semana Lunes–Domingo y arranca la rejilla en lunes", () => {
    expect(mondayOf("2026-12-01")).toBe("2026-11-30");
    expect(sundayOf("2026-12-01")).toBe("2026-12-06");
    const grid = calendarGrid(2026, 12);
    expect(grid).toHaveLength(42);
    expect(grid[0]?.iso).toBe("2026-11-30");
    expect(grid[1]?.iso).toBe("2026-12-01");
    expect(defaultDateRange("2026-12-20", "2026-12")).toEqual({
      start: "2026-12-01",
      end: "2026-12-31",
    });
  });
});
