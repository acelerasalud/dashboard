import { describe, expect, it } from "vitest";
import {
  aggregateFunnelPerformance,
  computeRoas,
  funnelCashNew,
  isDelayedCash,
  progressBalance100k,
  splitCash,
} from "../../src/domain/caja-ventas/rules";
import type { FunnelOperation, FunnelPerformanceRow } from "../../src/domain/caja-ventas/entities";

describe("reglas contables", () => {
  it("calcula ROAS solo sobre cash nuevo", () => {
    expect(computeRoas(8000, 1301.6)).toBe(6.15);
    expect(computeRoas(8000, 0)).toBeNull();
  });

  it("separa cash nuevo y atrasado", () => {
    expect(splitCash(43629.62, 43176.24)).toEqual({
      cashNew: 43629.62,
      cashDelayed: 43176.24,
      total: 86805.86,
    });
    expect(isDelayedCash("2026-11", "2026-12")).toBe(true);
    expect(isDelayedCash("2026-12", "2026-12")).toBe(false);
  });

  it("excluye bajas del cash nuevo del embudo", () => {
    const rows: FunnelOperation[] = [
      {
        id: "1",
        monthKey: "2026-12",
        weekCode: "S2",
        funnel: "webinar",
        clientName: "Victoria",
        closerLabel: "Alex",
        operationDate: "2026-12-11",
        operationDateLabel: "11-12",
        operationType: "Venta nueva",
        statusLabel: "Cerrado",
        statusBadgeTone: "success",
        cashNewEur: 4000,
        cashNewUsd: 4320,
        billedEur: 4000,
        billedUsd: 4500,
        excludedFromFunnelCash: false,
        excludedCashNoteEur: null,
        sourceTag: null,
        note: null,
      },
      {
        id: "2",
        monthKey: "2026-12",
        weekCode: "S2",
        funnel: "webinar",
        clientName: "Paula Lucas",
        closerLabel: "Alex",
        operationDate: "2026-12-09",
        operationDateLabel: "09-12",
        operationType: "Venta nueva",
        statusLabel: "No Compra",
        statusBadgeTone: "danger",
        cashNewEur: 0,
        cashNewUsd: 0,
        billedEur: 0,
        billedUsd: 0,
        excludedFromFunnelCash: true,
        excludedCashNoteEur: 150,
        sourceTag: null,
        note: null,
      },
    ];
    expect(funnelCashNew(rows)).toBe(4000);
  });

  it("agrega ROAS semanal con cash nuevo total / inversión total", () => {
    const rows: FunnelPerformanceRow[] = [
      {
        monthKey: "2026-12",
        weekCode: "S1",
        funnel: "vsl",
        adSpend: 500,
        adCurrency: "EUR",
        clicks: 100,
        impressions: 1000,
        cpc: 5,
        ctr: 10,
        nexusOpportunitiesCount: 1,
        metaLeadsCount: null,
        zerochatsActiveLeads: null,
        totalOperations: 1,
        activeSalesCount: 1,
        cashNewEur: 4000,
        cashNewUsd: 4320,
        billedEur: 4000,
        billedUsd: 4500,
        cpo: 500,
        roas: 8,
      },
      {
        monthKey: "2026-12",
        weekCode: "S2",
        funnel: "vsl",
        adSpend: 500,
        adCurrency: "EUR",
        clicks: 100,
        impressions: 1000,
        cpc: 5,
        ctr: 10,
        nexusOpportunitiesCount: 1,
        metaLeadsCount: null,
        zerochatsActiveLeads: null,
        totalOperations: 1,
        activeSalesCount: 1,
        cashNewEur: 4000,
        cashNewUsd: 4320,
        billedEur: 4000,
        billedUsd: 4500,
        cpo: 500,
        roas: 8,
      },
    ];
    expect(aggregateFunnelPerformance(rows)?.roas).toBe(8);
    expect(aggregateFunnelPerformance(rows)?.cashNewEur).toBe(8000);
  });

  it("calcula el progreso hacia 100k", () => {
    const progress = progressBalance100k({
      cashNewUsd: 43629.62,
      cashDelayedUsd: 43176.24,
      totalCashUsd: 86805.86,
      goalUsd: 100000,
    });
    expect(progress.pctGoal).toBe(86.8);
    expect(progress.remainingUsd).toBeCloseTo(13194.14, 2);
    expect(progress.newSharePct).toBeCloseTo(43.62962, 4);
    expect(progress.delayedSharePct).toBeCloseTo(43.17624, 4);
  });
});
