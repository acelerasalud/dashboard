import type {
  CerradoCohortMonthly,
  CerradoCohortRange,
  CerradoCohortView,
  CerradoCohortWeekly,
  CerradoRow,
  FunnelCohortMonthly,
  FunnelCohortRange,
  FunnelCohortView,
  FunnelCohortWeekly,
  FunnelType,
  WeekFilter,
} from "./entities";
import { laterCollectedSubtitleAmount } from "./cohort";
import { EMPTY_ACQUISITION, resolveAcquisitionMetrics } from "./acquisition";
import { computeCashCollectedRoas, computeRoasFacturado, sumBy } from "./rules";

export const CERRADO_KPI_ORDER = [
  "facturado",
  "recolectado_de_lo_facturado",
  "recibido_de_anteriores",
] as const;

export const FUNNEL_KPI_ORDER = [
  "dinero_invertido",
  "facturado",
  "recolectado_de_lo_facturado",
  "recibido_de_anteriores",
  "roas_facturado",
  "cash_collected_roas",
] as const;

export const CERRADO_KPI_LABELS = {
  facturado: "Facturado",
  recolectado_de_lo_facturado: "Recolectado de lo facturado",
  recibido_de_anteriores: "Recibido de anteriores",
} as const;

export const FUNNEL_KPI_LABELS = {
  dinero_invertido: "Dinero invertido",
  facturado: "Facturado",
  recolectado_de_lo_facturado: "Recolectado de lo facturado",
  recibido_de_anteriores: "Recibido de anteriores",
  roas_facturado: "ROAS facturado",
  cash_collected_roas: "Cash Collected ROAS",
} as const;

export type CerradoKpiId = (typeof CERRADO_KPI_ORDER)[number];
export type FunnelKpiId = (typeof FUNNEL_KPI_ORDER)[number];

export function cerradoKpiLabels(): string[] {
  return CERRADO_KPI_ORDER.map((id) => CERRADO_KPI_LABELS[id]);
}

export function funnelKpiLabels(): string[] {
  return FUNNEL_KPI_ORDER.map((id) => FUNNEL_KPI_LABELS[id]);
}

const EMPTY_CERRADO: CerradoCohortView = {
  salesRows: 0,
  facturadoEur: 0,
  facturadoUsd: 0,
  recolectadoDeLoFacturadoEur: 0,
  recolectadoDeLoFacturadoUsd: 0,
  recolectadoMesesPosterioresEur: 0,
  recolectadoMesesPosterioresUsd: 0,
  recibidoDeAnterioresEur: 0,
  recibidoDeAnterioresUsd: 0,
  pendienteDeLoFacturadoEur: 0,
  ...EMPTY_ACQUISITION,
};

const EMPTY_FUNNEL: FunnelCohortView = {
  dineroInvertidoEur: 0,
  facturadoEur: 0,
  facturadoUsd: 0,
  recolectadoDeLoFacturadoEur: 0,
  recolectadoDeLoFacturadoUsd: 0,
  recolectadoMesesPosterioresEur: 0,
  recibidoDeAnterioresEur: 0,
  recibidoDeAnterioresUsd: 0,
  roasFacturado: null,
  cashCollectedRoas: null,
  activeSalesCount: 0,
  clicks: 0,
  impressions: 0,
  llamadasCount: 0,
  costePorLlamadaEur: null,
  costePorLlamadaRelativoPct: null,
  cierresCount: 0,
  cacEur: null,
  cacRelativoPct: null,
};

export const ACQUISITION_KPI_ORDER = [
  "llamadas",
  "coste_por_llamada",
  "coste_por_llamada_relativo",
  "cac",
  "cac_relativo",
] as const;

export const ACQUISITION_KPI_LABELS = {
  llamadas: "Llamadas",
  coste_por_llamada: "Coste por llamada",
  coste_por_llamada_relativo: "Coste / llamada relativo",
  cac: "CAC",
  cac_relativo: "CAC relativo",
} as const;

export function acquisitionKpiLabels(): string[] {
  return ACQUISITION_KPI_ORDER.map((id) => ACQUISITION_KPI_LABELS[id]);
}

export function laterCollectedFromSales(rows: readonly CerradoRow[], week: WeekFilter): {
  eur: number;
  usd: number;
} {
  const visible = week === "all" ? rows : rows.filter((row) => row.weekCode === week);
  return {
    eur: sumBy(visible, (row) => row.collectedLaterMonthsEur),
    usd: sumBy(visible, (row) => row.collectedLaterMonthsUsd),
  };
}

export function resolveCerradoCohortView(
  monthly: CerradoCohortMonthly | null,
  weekly: readonly CerradoCohortWeekly[],
  week: WeekFilter,
  salesRows: readonly CerradoRow[],
): CerradoCohortView {
  if (week === "all") {
    if (!monthly) {
      return EMPTY_CERRADO;
    }
    return {
      salesRows: monthly.salesRows,
      facturadoEur: monthly.facturadoEur,
      facturadoUsd: monthly.facturadoUsd,
      recolectadoDeLoFacturadoEur: monthly.recolectadoDeLoFacturadoEur,
      recolectadoDeLoFacturadoUsd: monthly.recolectadoDeLoFacturadoUsd,
      recolectadoMesesPosterioresEur: monthly.recolectadoMesesPosterioresEur,
      recolectadoMesesPosterioresUsd: monthly.recolectadoMesesPosterioresUsd,
      recibidoDeAnterioresEur: monthly.recibidoDeAnterioresEur,
      recibidoDeAnterioresUsd: monthly.recibidoDeAnterioresUsd,
      pendienteDeLoFacturadoEur: monthly.pendienteDeLoFacturadoEur,
      ...EMPTY_ACQUISITION,
    };
  }
  const row = weekly.find((item) => item.weekCode === week);
  const later = laterCollectedFromSales(salesRows, week);
  if (!row) {
    return { ...EMPTY_CERRADO, recolectadoMesesPosterioresEur: later.eur, recolectadoMesesPosterioresUsd: later.usd };
  }
  return {
    salesRows: row.salesRows,
    facturadoEur: row.facturadoEur,
    facturadoUsd: row.facturadoUsd,
    recolectadoDeLoFacturadoEur: row.recolectadoDeLoFacturadoEur,
    recolectadoDeLoFacturadoUsd: row.recolectadoDeLoFacturadoUsd,
    recolectadoMesesPosterioresEur: later.eur,
    recolectadoMesesPosterioresUsd: later.usd,
    recibidoDeAnterioresEur: row.recibidoDeAnterioresEur,
    recibidoDeAnterioresUsd: row.recibidoDeAnterioresUsd,
    pendienteDeLoFacturadoEur: row.pendienteDeLoFacturadoEur,
    ...EMPTY_ACQUISITION,
  };
}

export function cerradoViewFromRange(range: CerradoCohortRange | null): CerradoCohortView {
  if (!range) {
    return EMPTY_CERRADO;
  }
  const acquisition = resolveAcquisitionMetrics({
    llamadasCount: range.llamadasCount,
    cierresCount: range.cierresCount,
    dineroInvertidoEur: range.dineroInvertidoEur,
    costePorLlamadaEur: range.costePorLlamadaEur,
    costePorLlamadaRelativoPct: range.costePorLlamadaRelativoPct,
    cacEur: range.cacEur,
    cacRelativoPct: range.cacRelativoPct,
  });
  return {
    salesRows: range.salesRows,
    facturadoEur: range.facturadoEur,
    facturadoUsd: range.facturadoUsd,
    recolectadoDeLoFacturadoEur: range.recolectadoDeLoFacturadoEur,
    recolectadoDeLoFacturadoUsd: range.recolectadoDeLoFacturadoUsd,
    recolectadoMesesPosterioresEur: range.recolectadoPosteriorAlRangoEur,
    recolectadoMesesPosterioresUsd: range.recolectadoPosteriorAlRangoUsd,
    recibidoDeAnterioresEur: range.recibidoDeAnterioresEur,
    recibidoDeAnterioresUsd: range.recibidoDeAnterioresUsd,
    pendienteDeLoFacturadoEur: range.pendienteDeLoFacturadoEur,
    ...acquisition,
  };
}

export function funnelViewFromRange(row: FunnelCohortRange | null | undefined): FunnelCohortView {
  if (!row) {
    return EMPTY_FUNNEL;
  }
  const acquisition = resolveAcquisitionMetrics({
    llamadasCount: row.llamadasCount,
    cierresCount: row.cierresCount,
    dineroInvertidoEur: row.dineroInvertidoEur,
    costePorLlamadaEur: row.costePorLlamadaEur,
    costePorLlamadaRelativoPct: row.costePorLlamadaRelativoPct,
    cacEur: row.cacEur,
    cacRelativoPct: row.cacRelativoPct,
  });
  return {
    facturadoEur: row.facturadoEur,
    facturadoUsd: row.facturadoUsd,
    recolectadoDeLoFacturadoEur: row.recolectadoDeLoFacturadoEur,
    recolectadoDeLoFacturadoUsd: row.recolectadoDeLoFacturadoUsd,
    recolectadoMesesPosterioresEur: row.recolectadoPosteriorAlRangoEur,
    recibidoDeAnterioresEur: row.recibidoDeAnterioresEur,
    recibidoDeAnterioresUsd: row.recibidoDeAnterioresUsd,
    roasFacturado: row.roasFacturado ?? computeRoasFacturado(row.facturadoEur, row.dineroInvertidoEur),
    cashCollectedRoas:
      row.cashCollectedRoas ?? computeCashCollectedRoas(row.recolectadoDeLoFacturadoEur, row.dineroInvertidoEur),
    activeSalesCount: row.activeSalesCount,
    clicks: row.clicks,
    impressions: row.impressions,
    ...acquisition,
  };
}

export function resolveFunnelCohortView(
  monthly: readonly FunnelCohortMonthly[],
  weekly: readonly FunnelCohortWeekly[],
  funnel: FunnelType,
  week: WeekFilter,
): FunnelCohortView {
  if (week === "all") {
    const row = monthly.find((item) => item.funnel === funnel);
    if (!row) {
      return EMPTY_FUNNEL;
    }
    return {
      dineroInvertidoEur: row.dineroInvertidoEur,
      facturadoEur: row.facturadoEur,
      facturadoUsd: row.facturadoUsd,
      recolectadoDeLoFacturadoEur: row.recolectadoDeLoFacturadoEur,
      recolectadoDeLoFacturadoUsd: row.recolectadoDeLoFacturadoUsd,
      recolectadoMesesPosterioresEur: row.recolectadoMesesPosterioresEur,
      recibidoDeAnterioresEur: row.recibidoDeAnterioresEur,
      recibidoDeAnterioresUsd: row.recibidoDeAnterioresUsd,
      roasFacturado: row.roasFacturado ?? computeRoasFacturado(row.facturadoEur, row.dineroInvertidoEur),
      cashCollectedRoas:
        row.cashCollectedRoas ?? computeCashCollectedRoas(row.recolectadoDeLoFacturadoEur, row.dineroInvertidoEur),
      activeSalesCount: row.activeSalesCount,
      clicks: row.clicks,
      impressions: row.impressions,
      llamadasCount: 0,
      costePorLlamadaEur: null,
      costePorLlamadaRelativoPct: null,
      cierresCount: row.activeSalesCount,
      cacEur: null,
      cacRelativoPct: null,
    };
  }
  const row = weekly.find((item) => item.funnel === funnel && item.weekCode === week);
  if (!row) {
    return EMPTY_FUNNEL;
  }
  return {
    dineroInvertidoEur: row.dineroInvertidoEur,
    facturadoEur: row.facturadoEur,
    facturadoUsd: row.facturadoUsd,
    recolectadoDeLoFacturadoEur: row.recolectadoDeLoFacturadoEur,
    recolectadoDeLoFacturadoUsd: row.recolectadoDeLoFacturadoUsd,
    recolectadoMesesPosterioresEur: 0,
    recibidoDeAnterioresEur: row.recibidoDeAnterioresEur,
    recibidoDeAnterioresUsd: row.recibidoDeAnterioresUsd,
    roasFacturado: row.roasFacturado ?? computeRoasFacturado(row.facturadoEur, row.dineroInvertidoEur),
    cashCollectedRoas:
      row.cashCollectedRoas ?? computeCashCollectedRoas(row.recolectadoDeLoFacturadoEur, row.dineroInvertidoEur),
    activeSalesCount: row.activeSalesCount,
    clicks: row.clicks,
    impressions: row.impressions,
    llamadasCount: 0,
    costePorLlamadaEur: null,
    costePorLlamadaRelativoPct: null,
    cierresCount: row.activeSalesCount,
    cacEur: null,
    cacRelativoPct: null,
  };
}

export function cerradoLaterCollectedAmount(view: CerradoCohortView): number {
  return laterCollectedSubtitleAmount(view.recolectadoMesesPosterioresEur);
}

export function funnelLaterCollectedAmount(view: FunnelCohortView): number {
  return laterCollectedSubtitleAmount(view.recolectadoMesesPosterioresEur);
}
