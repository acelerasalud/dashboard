import { describe, expect, it } from "vitest";
import {
  asNumber,
  mapCerradoCohortMonthly,
  mapCerradoCohortRange,
  mapCerradoRow,
  mapFunnelCallsWeekly,
  mapFunnelCohortMonthly,
  mapFunnelCohortRange,
  mapReportingMonth,
  reportingMonthToPersistence,
} from "../../src/infrastructure/supabase/mappers";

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

  it("mapea una venta de cohorte con cobro posterior", () => {
    const mapped = mapCerradoRow({
      id: "row-2",
      month_key: "2026-11",
      week_code: "S2",
      in_excel: true,
      excel_raw_name: "Ana",
      client_name: "Ana Pérez",
      funnel: "social",
      funnel_label: "Social",
      closer_label: "Alex",
      sale_date_label: "12-11",
      excel_received_eur: "0.00",
      excel_billed_eur: "4000.00",
      billed_eur: "4000.00",
      billed_usd: "4320.00",
      reconciliation_status: "parcial",
      status_badge_tone: "warning",
      status_label: "Parcial",
      moved_to_delayed_cash: false,
      verification_note: "Cobrado en diciembre",
      linked_payments_count: 2,
      cohort_collected_eur: "4000.00",
      cohort_collected_usd: "4320.00",
      collected_same_month_eur: "1500.00",
      collected_later_months_eur: "2500.00",
      collected_later_months_usd: "2700.00",
      cohort_pending_eur: "0.00",
      last_payment_date: "2026-12-04",
    });
    expect(mapped.ok).toBe(true);
    if (mapped.ok) {
      expect(mapped.value.cohortCollectedEur).toBe(4000);
      expect(mapped.value.collectedLaterMonthsEur).toBe(2500);
      expect(mapped.value.cohortPendingEur).toBe(0);
      expect(mapped.value.lastPaymentDate).toBe("2026-12-04");
    }
  });

  it("mapea las vistas mensuales de cohorte", () => {
    const cerrado = mapCerradoCohortMonthly({
      month_key: "2026-11",
      sales_rows: 26,
      facturado_eur: "91500.00",
      facturado_usd: "101140.00",
      recolectado_de_lo_facturado_eur: "69388.56",
      recolectado_de_lo_facturado_usd: "74775.48",
      recolectado_en_mismo_mes_eur: "34608.56",
      recolectado_meses_posteriores_eur: "34780.00",
      recolectado_meses_posteriores_usd: "37562.40",
      recibido_de_anteriores_eur: "23518.08",
      recibido_de_anteriores_usd: "25399.53",
      pendiente_de_lo_facturado_eur: "22111.44",
    });
    expect(cerrado.ok).toBe(true);
    if (cerrado.ok) {
      expect(cerrado.value.recolectadoMesesPosterioresEur).toBe(34780);
    }

    const funnel = mapFunnelCohortMonthly({
      month_key: "2026-12",
      funnel: "backend",
      dinero_invertido_eur: "0.00",
      facturado_eur: "14920.00",
      facturado_usd: "16400.00",
      recolectado_de_lo_facturado_eur: "12420.00",
      recolectado_de_lo_facturado_usd: "13413.60",
      recolectado_meses_posteriores_eur: "0.00",
      recibido_de_anteriores_eur: "12500.00",
      recibido_de_anteriores_usd: "13500.00",
      roas_facturado: null,
      cash_collected_roas: null,
      active_sales_count: 4,
      clicks: 0,
      impressions: 0,
      nexus_opportunities_count: 0,
    });
    expect(funnel.ok).toBe(true);
    if (funnel.ok) {
      expect(funnel.value.roasFacturado).toBeNull();
      expect(funnel.value.cashCollectedRoas).toBeNull();
    }
  });

  it("mapea las RPCs de rango libre y llamadas semanales", () => {
    const cerrado = mapCerradoCohortRange({
      range_start: "2026-12-01",
      range_end: "2026-12-20",
      sales_rows: 8,
      cierres_count: 6,
      dinero_invertido_eur: "2400.00",
      facturado_eur: "24000.00",
      facturado_usd: "25920.00",
      recolectado_de_lo_facturado_eur: "12000.00",
      recolectado_de_lo_facturado_usd: "12960.00",
      recolectado_posterior_al_rango_eur: "0.00",
      recolectado_posterior_al_rango_usd: "0.00",
      recibido_de_anteriores_eur: "1500.00",
      recibido_de_anteriores_usd: "1620.00",
      pendiente_de_lo_facturado_eur: "12000.00",
      roas_facturado: "10.00",
      cash_collected_roas: "5.00",
      llamadas_count: 30,
      coste_por_llamada_eur: "80.00",
      coste_por_llamada_relativo_pct: "2.00",
      cac_eur: "400.00",
      cac_relativo_pct: "10.00",
    });
    expect(cerrado.ok).toBe(true);
    if (cerrado.ok) {
      expect(cerrado.value.llamadasCount).toBe(30);
      expect(cerrado.value.cacEur).toBe(400);
    }

    const funnel = mapFunnelCohortRange({
      funnel: "backend",
      dinero_invertido_eur: "0.00",
      facturado_eur: "14920.00",
      facturado_usd: "16400.00",
      recolectado_de_lo_facturado_eur: "12420.00",
      recolectado_de_lo_facturado_usd: "13413.60",
      recolectado_posterior_al_rango_eur: "0.00",
      recibido_de_anteriores_eur: "12500.00",
      recibido_de_anteriores_usd: "13500.00",
      roas_facturado: null,
      cash_collected_roas: null,
      active_sales_count: 4,
      cierres_count: 4,
      llamadas_count: 0,
      coste_por_llamada_eur: null,
      coste_por_llamada_relativo_pct: null,
      cac_eur: null,
      cac_relativo_pct: null,
      clicks: 0,
      impressions: 0,
    });
    expect(funnel.ok).toBe(true);
    if (funnel.ok) {
      expect(funnel.value.cacEur).toBeNull();
      expect(funnel.value.costePorLlamadaEur).toBeNull();
    }

    const weekly = mapFunnelCallsWeekly({
      week_start: "2026-11-30",
      week_end: "2026-12-06",
      funnel: "vsl",
      llamadas_count: 5,
      dinero_invertido_eur: "400.00",
      coste_por_llamada_eur: "80.00",
      coste_por_llamada_relativo_pct: "2.00",
      cierres_count: 1,
      cac_eur: "400.00",
      cac_relativo_pct: "10.00",
    });
    expect(weekly.ok).toBe(true);
    if (weekly.ok) {
      expect(weekly.value.weekStart).toBe("2026-11-30");
      expect(weekly.value.funnel).toBe("vsl");
    }
  });
});
