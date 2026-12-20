import { describe, expect, it } from "vitest";
import {
  CERRADO_KPI_ORDER,
  FUNNEL_KPI_ORDER,
  cerradoKpiLabels,
  funnelKpiLabels,
  resolveCerradoCohortView,
  resolveFunnelCohortView,
} from "../../src/domain/caja-ventas/kpis";
import { computeCashCollectedRoas, computeRoasFacturado } from "../../src/domain/caja-ventas/rules";
import type { CerradoCohortMonthly, FunnelCohortMonthly } from "../../src/domain/caja-ventas/entities";

const monthly: CerradoCohortMonthly = {
  monthKey: "2026-11",
  salesRows: 26,
  facturadoEur: 91500,
  facturadoUsd: 101140,
  recolectadoDeLoFacturadoEur: 69388.56,
  recolectadoDeLoFacturadoUsd: 74775.48,
  recolectadoEnMismoMesEur: 34608.56,
  recolectadoMesesPosterioresEur: 34780,
  recolectadoMesesPosterioresUsd: 37562.4,
  recibidoDeAnterioresEur: 23518.08,
  recibidoDeAnterioresUsd: 25399.53,
  pendienteDeLoFacturadoEur: 22111.44,
};

const funnel: FunnelCohortMonthly = {
  monthKey: "2026-12",
  funnel: "backend",
  dineroInvertidoEur: 0,
  facturadoEur: 14920,
  facturadoUsd: 16400,
  recolectadoDeLoFacturadoEur: 12420,
  recolectadoDeLoFacturadoUsd: 13413.6,
  recolectadoMesesPosterioresEur: 0,
  recibidoDeAnterioresEur: 12500,
  recibidoDeAnterioresUsd: 13500,
  roasFacturado: null,
  cashCollectedRoas: null,
  activeSalesCount: 4,
  clicks: 0,
  impressions: 0,
  nexusOpportunitiesCount: 0,
};

describe("orden de tarjetas KPI", () => {
  it("fija el orden de la vista general Cerrado", () => {
    expect([...CERRADO_KPI_ORDER]).toEqual([
      "facturado",
      "recolectado_de_lo_facturado",
      "recibido_de_anteriores",
    ]);
    expect(cerradoKpiLabels()).toEqual([
      "Facturado",
      "Recolectado de lo facturado",
      "Recibido de anteriores",
    ]);
  });

  it("fija el orden de las vistas de embudo", () => {
    expect([...FUNNEL_KPI_ORDER]).toEqual([
      "dinero_invertido",
      "facturado",
      "recolectado_de_lo_facturado",
      "recibido_de_anteriores",
      "roas_facturado",
      "cash_collected_roas",
    ]);
    expect(funnelKpiLabels()).toEqual([
      "Dinero invertido",
      "Facturado",
      "Recolectado de lo facturado",
      "Recibido de anteriores",
      "ROAS facturado",
      "Cash Collected ROAS",
    ]);
  });

  it("expone el cobro posterior en la vista mensual de Cerrado", () => {
    const view = resolveCerradoCohortView(monthly, [], "all", []);
    expect(view.facturadoEur).toBe(91500);
    expect(view.recolectadoMesesPosterioresEur).toBe(34780);
  });

  it("calcula ROAS facturado y Cash Collected ROAS, y deja raya si la inversión es 0", () => {
    expect(computeRoasFacturado(8000, 1306.99)).toBe(6.12);
    expect(computeCashCollectedRoas(12273, 3522.57)).toBe(3.48);
    expect(computeRoasFacturado(14920, 0)).toBeNull();
    expect(computeCashCollectedRoas(12420, 0)).toBeNull();
    const view = resolveFunnelCohortView([funnel], [], "backend", "all");
    expect(view.roasFacturado).toBeNull();
    expect(view.cashCollectedRoas).toBeNull();
  });
});
