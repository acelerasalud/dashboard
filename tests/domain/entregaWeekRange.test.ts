import { describe, expect, it } from "vitest";
import type { ClientWeeklyMetrics } from "../../src/domain/entrega/entities";
import { filterWeeksByRange, isValidOptionalRange, rangeForPreset } from "../../src/domain/entrega/weekRange";

function week(weekStart: string): ClientWeeklyMetrics {
  return {
    id: weekStart,
    clientId: "c1",
    weekStart,
    weekLabel: weekStart,
    metrics: {},
    statuses: {},
    notes: null,
    ticketEur: 500,
    ticketIsDefault: true,
  };
}

const weeks = [
  week("2026-12-14"),
  week("2026-12-07"),
  week("2026-11-30"),
  week("2026-11-23"),
  week("2026-11-16"),
  week("2026-11-09"),
];

describe("rango de fechas de métricas semanales", () => {
  it("recorta las últimas 4 y 8 semanas desde la más reciente", () => {
    expect(rangeForPreset("last4", weeks)).toEqual({ start: "2026-11-23", end: "2026-12-14" });
    expect(filterWeeksByRange(weeks, rangeForPreset("last4", weeks)).map((item) => item.weekStart)).toEqual([
      "2026-12-14",
      "2026-12-07",
      "2026-11-30",
      "2026-11-23",
    ]);
    expect(filterWeeksByRange(weeks, rangeForPreset("last8", weeks))).toHaveLength(6);
  });

  it("devuelve todo el histórico y respeta un rango personalizado", () => {
    expect(filterWeeksByRange(weeks, rangeForPreset("all", weeks))).toHaveLength(6);
    expect(
      filterWeeksByRange(weeks, rangeForPreset("custom", weeks, { start: "2026-11-30", end: "2026-12-07" })).map(
        (item) => item.weekStart,
      ),
    ).toEqual(["2026-12-07", "2026-11-30"]);
  });

  it("rechaza un rango invertido", () => {
    expect(isValidOptionalRange("2026-12-14", "2026-12-01")).toBe(false);
    expect(isValidOptionalRange("2026-12-01", "2026-12-14")).toBe(true);
  });
});
