import { describe, expect, it } from "vitest";
import { asNumber, mapCerradoRow, mapReportingMonth, reportingMonthToPersistence } from "../../src/infrastructure/supabase/mappers";

describe("mappers", () => {
  it("acepta numeric de Postgres como string", () => {
    expect(asNumber("4000.00", "amount")).toEqual({ ok: true, value: 4000 });
  });

  it("rechaza filas incompletas con Result", () => {
    const result = mapReportingMonth({ month_key: "2026-12" });
    expect(result.ok).toBe(false);
  });

  it("mapea un mes y lo devuelve a persistencia", () => {
    const mapped = mapReportingMonth({
      month_key: "2026-12",
      label: "Diciembre 2026",
      short_label: "dic",
      all_label: "Todo el mes (1–20 dic)",
      cutoff_label: "Corte domingo 20-12-2026",
      goal_usd: "100000.00",
      weekly_goal_usd: "25000.00",
      fx_eur_usd: "1.080000",
      days_remaining: 11,
      excel_file_id: "abc",
      excel_tab_name: "DIC",
      verification_summary: "ok",
      limitation_summary: null,
    });
    expect(mapped.ok).toBe(true);
    if (mapped.ok) {
      expect(mapped.value.goalUsd).toBe(100000);
      expect(reportingMonthToPersistence(mapped.value).month_key).toBe("2026-12");
    }
  });

  it("mapea una fila de cerrado", () => {
    const mapped = mapCerradoRow({
      id: "row-1",
      month_key: "2026-12",
      week_code: "S1",
      in_excel: true,
      excel_raw_name: "Julia",
      client_name: "Julia Escudero de la Cruz",
      funnel: "vsl",
      funnel_label: "VSL",
      closer_label: "Rubén",
      sale_date_label: "02-12",
      excel_received_eur: "4000.00",
      excel_billed_eur: "4000.00",
      excel_billed_label: null,
      real_received_eur: "4000.00",
      billed_eur: "4000.00",
      reconciliation_status: "encaja",
      status_badge_tone: "success",
      status_label: "Encaja",
      moved_to_delayed_cash: false,
      verification_note: "Stripe",
    });
    expect(mapped.ok).toBe(true);
    if (mapped.ok) {
      expect(mapped.value.clientName).toBe("Julia Escudero de la Cruz");
      expect(mapped.value.realReceivedEur).toBe(4000);
    }
  });
});
