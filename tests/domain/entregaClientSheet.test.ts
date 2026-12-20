import { describe, expect, it } from "vitest";
import {
  CLIENT_SHEET_COLUMNS,
  CLIENT_SHEET_METRIC_KEYS,
  DEFAULT_REFERENCE_TICKET_EUR,
  type ClientMonthlyMetrics,
} from "../../src/domain/entrega/entities";
import {
  clientSheetColumnLabels,
  filterMonthsByRange,
  formatMonthLabelEs,
  formatReferenceTicketLabel,
  formatSheetMetricValue,
  formatWeeksCountBadge,
  resolveReferenceTicket,
} from "../../src/domain/entrega/clientSheet";
import { rangeForPreset } from "../../src/domain/entrega/weekRange";
import type { ClientWeeklyMetrics } from "../../src/domain/entrega/entities";

function month(overrides: Partial<ClientMonthlyMetrics> & Pick<ClientMonthlyMetrics, "monthKey" | "monthStart">): ClientMonthlyMetrics {
  return {
    clientId: "c1",
    weeksCount: 2,
    ticketEur: 500,
    ticketIsDefault: true,
    metrics: {
      inversion_eur: 210.82,
      nuevos_seguidores: 396,
      coste_seguidor: 0.53,
      pct_visita_seguidor: 18.26,
      ofertas_llamada: 21,
      tasa_oferta: 5.3,
      ofertas_aceptadas: null,
      tasa_aceptacion: 14.29,
      llamadas: 3,
      cpll_relativo: 14.05,
      ventas: 3,
      tasa_cierre: 100,
      cac_relativo: 14.05,
    },
    statuses: {
      coste_seguidor: "green",
      pct_visita_seguidor: "yellow",
      tasa_oferta: "yellow",
      tasa_aceptacion: "red",
      tasa_cierre: "blue",
      cpll_relativo: "red",
      cac_relativo: "green",
    },
    ...overrides,
  };
}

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

describe("hoja de métricas del cliente", () => {
  it("expone las columnas de la tabla completa, incluidas las nuevas", () => {
    expect(CLIENT_SHEET_METRIC_KEYS).toEqual([
      "inversion_eur",
      "nuevos_seguidores",
      "coste_seguidor",
      "pct_visita_seguidor",
      "ofertas_llamada",
      "tasa_oferta",
      "ofertas_aceptadas",
      "tasa_aceptacion",
      "llamadas",
      "cpll_relativo",
      "ventas",
      "tasa_cierre",
      "cac_relativo",
    ]);
    expect(clientSheetColumnLabels()).toEqual([
      "Mes / Semana",
      "Inversión",
      "Seguidores",
      "Coste / seg.",
      "% Visita → Seg.",
      "Ofertas lanzadas",
      "Tasa oferta",
      "Ofertas aceptadas",
      "Tasa aceptación",
      "Llamadas",
      "CPLL relativo",
      "Ventas",
      "Tasa cierre",
      "CAC relativo",
    ]);
    expect(CLIENT_SHEET_COLUMNS.filter((column) => column.semaphore).map((column) => column.key)).toEqual([
      "coste_seguidor",
      "pct_visita_seguidor",
      "tasa_oferta",
      "tasa_aceptacion",
      "cpll_relativo",
      "tasa_cierre",
      "cac_relativo",
    ]);
  });

  it("formatea la vista mensual con etiqueta Dic 2026 y badge de semanas", () => {
    const december = month({ monthKey: "2026-12", monthStart: "2026-12-01", weeksCount: 3 });
    expect(formatMonthLabelEs(december.monthKey)).toBe("Dic 2026");
    expect(formatWeeksCountBadge(december.weeksCount)).toBe("3 sem.");
    expect(formatSheetMetricValue("ofertas_aceptadas", december.metrics.ofertas_aceptadas)).toBe("—");
    expect(formatSheetMetricValue("cpll_relativo", december.metrics.cpll_relativo)).toBe("14,05 %");
    expect(formatSheetMetricValue("cac_relativo", december.metrics.cac_relativo)).toBe("14,05 %");
    expect(formatSheetMetricValue("inversion_eur", december.metrics.inversion_eur)).toBe("210,82 €");
  });

  it("muestra el ticket de 500 € por defecto y el ticket real cuando consta", () => {
    expect(DEFAULT_REFERENCE_TICKET_EUR).toBe(500);
    expect(formatReferenceTicketLabel(resolveReferenceTicket([]))).toBe("Ticket de referencia: 500 € (por defecto)");
    expect(
      formatReferenceTicketLabel(
        resolveReferenceTicket([{ ticketEur: 500, ticketIsDefault: true }]),
      ),
    ).toBe("Ticket de referencia: 500 € (por defecto)");
    expect(
      formatReferenceTicketLabel(
        resolveReferenceTicket([{ ticketEur: 297, ticketIsDefault: false }]),
      ),
    ).toBe("Ticket de referencia: 297 €");
  });

  it("aplica el rango de fechas también a la vista mensual", () => {
    const months = [
      month({ monthKey: "2026-12", monthStart: "2026-12-01", weeksCount: 3 }),
      month({ monthKey: "2026-11", monthStart: "2026-11-01", weeksCount: 4 }),
      month({ monthKey: "2026-10", monthStart: "2026-10-01", weeksCount: 4 }),
    ];
    const weeks = [week("2026-12-14"), week("2026-12-07"), week("2026-11-30"), week("2026-11-23")];
    expect(filterMonthsByRange(months, rangeForPreset("last4", weeks)).map((item) => item.monthKey)).toEqual([
      "2026-12",
      "2026-11",
    ]);
    expect(filterMonthsByRange(months, { start: "2026-12-01", end: "2026-12-31" }).map((item) => item.monthKey)).toEqual([
      "2026-12",
    ]);
  });
});
