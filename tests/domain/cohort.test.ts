import { describe, expect, it } from "vitest";
import {
  attributeCohortPayment,
  cohortPendingEur,
  isLaterCollection,
  isReceivedFromPreviousMonth,
  isReceivedFromPreviousWeek,
} from "../../src/domain/caja-ventas/cohort";

describe("norma contable de cohortes", () => {
  it("atribuye un cobro posterior a la cohorte de facturación y a recibido de anteriores", () => {
    const payment = {
      saleMonthKey: "2026-11",
      saleWeekCode: "S2" as const,
      saleDate: "2026-11-12",
      collectionMonthKey: "2026-12",
      collectionWeekCode: "S1" as const,
      amountEur: 34780,
      amountUsd: 37562.4,
    };
    const attribution = attributeCohortPayment(payment);
    expect(attribution.recolectadoMonthKey).toBe("2026-11");
    expect(attribution.recolectadoWeekCode).toBe("S2");
    expect(attribution.countsAsRecolectadoDeLoFacturado).toBe(true);
    expect(attribution.countsAsRecibidoDeAnteriores).toBe(true);
    expect(attribution.reducesSalePending).toBe(true);
    expect(isLaterCollection("2026-11", "2026-12")).toBe(true);
    expect(isReceivedFromPreviousMonth("2026-11", "2026-12")).toBe(true);
  });

  it("no marca como recibido de anteriores un cobro del mismo mes de venta", () => {
    const attribution = attributeCohortPayment({
      saleMonthKey: "2026-12",
      saleWeekCode: "S1",
      saleDate: "2026-12-03",
      collectionMonthKey: "2026-12",
      collectionWeekCode: "S1",
      amountEur: 4000,
      amountUsd: 4320,
    });
    expect(attribution.countsAsRecolectadoDeLoFacturado).toBe(true);
    expect(attribution.countsAsRecibidoDeAnteriores).toBe(false);
  });

  it("en vista semanal, una venta de S1 cobrada en S3 cuenta como recibido de anteriores", () => {
    expect(isReceivedFromPreviousWeek("2026-12", "2026-12-03", "2026-12", "2026-12-15")).toBe(true);
    expect(isReceivedFromPreviousWeek("2026-12", "2026-12-16", "2026-12", "2026-12-15")).toBe(false);
  });

  it("reduce el pendiente de la venta al cobrar después", () => {
    expect(cohortPendingEur(8000, 4000)).toBe(4000);
    expect(cohortPendingEur(8000, 8000)).toBe(0);
    expect(cohortPendingEur(8000, 9000)).toBe(0);
  });
});
