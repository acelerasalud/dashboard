import type {
  BalanceProgress,
  BalanceSummary,
  CashAtrasadoRow,
  CashSplit,
  CerradoKpiRow,
  CerradoRow,
  FunnelOperation,
  FunnelPerformanceRow,
  WeekCode,
  WeekFilter,
} from "./entities";

export function isWeekCode(value: string): value is WeekCode {
  return value === "S1" || value === "S2" || value === "S3" || value === "S4" || value === "S5" || value === "SF";
}

export function matchesWeek(weekCode: WeekCode, filter: WeekFilter): boolean {
  return filter === "all" || weekCode === filter;
}

export function filterByWeek<T extends { weekCode: WeekCode }>(rows: readonly T[], filter: WeekFilter): T[] {
  return rows.filter((row) => matchesWeek(row.weekCode, filter));
}

export function sumBy<T>(rows: readonly T[], pick: (row: T) => number | null | undefined): number {
  return rows.reduce((total, row) => total + (pick(row) ?? 0), 0);
}

/** ROAS real = cash nuevo del embudo / inversión Meta. Nunca mezcla cash atrasado. */
export function computeRoas(cashNew: number, adSpend: number): number | null {
  if (adSpend <= 0) {
    return null;
  }
  return Math.round((cashNew / adSpend) * 100) / 100;
}

/** ROAS facturado = facturado / inversión. Adimensional; no depende de la divisa. */
export function computeRoasFacturado(facturado: number, inversion: number): number | null {
  return computeRoas(facturado, inversion);
}

/** Cash Collected ROAS = recolectado de lo facturado / inversión. Nunca incluye recibido de anteriores. */
export function computeCashCollectedRoas(recolectadoDeLoFacturado: number, inversion: number): number | null {
  return computeRoas(recolectadoDeLoFacturado, inversion);
}

export function splitCash(cashNew: number, cashDelayed: number): CashSplit {
  return {
    cashNew,
    cashDelayed,
    total: cashNew + cashDelayed,
  };
}

export function isDelayedCash(originalCloseMonth: string | null, collectionMonth: string): boolean {
  return originalCloseMonth !== null && originalCloseMonth < collectionMonth;
}

export function funnelCashNew(operations: readonly FunnelOperation[]): number {
  return sumBy(
    operations.filter((row) => !row.excludedFromFunnelCash),
    (row) => row.cashNewEur,
  );
}

export function aggregateCerradoKpis(rows: readonly CerradoKpiRow[]): CerradoKpiRow | null {
  if (rows.length === 0) {
    return null;
  }
  const first = rows[0];
  return {
    monthKey: first.monthKey,
    weekCode: first.weekCode,
    totalRows: sumBy(rows, (row) => row.totalRows),
    rowsEncaja: sumBy(rows, (row) => row.rowsEncaja),
    rowsAlert: sumBy(rows, (row) => row.rowsAlert),
    excelReceivedEur: sumBy(rows, (row) => row.excelReceivedEur),
    excelBilledEur: sumBy(rows, (row) => row.excelBilledEur),
    realReceivedCurrentMonthEur: sumBy(rows, (row) => row.realReceivedCurrentMonthEur),
    realReceivedCurrentMonthUsd: sumBy(rows, (row) => row.realReceivedCurrentMonthUsd),
    excelPrevMonthColadosEur: sumBy(rows, (row) => row.excelPrevMonthColadosEur),
    sinCobroConfirmadoEur: sumBy(rows, (row) => row.sinCobroConfirmadoEur),
    billedEur: sumBy(rows, (row) => row.billedEur),
    billedUsd: sumBy(rows, (row) => row.billedUsd),
  };
}

export function aggregateFunnelPerformance(
  rows: readonly FunnelPerformanceRow[],
): FunnelPerformanceRow | null {
  if (rows.length === 0) {
    return null;
  }
  const first = rows[0];
  const adSpend = sumBy(rows, (row) => row.adSpend);
  const cashNewEur = sumBy(rows, (row) => row.cashNewEur);
  const clicks = sumBy(rows, (row) => row.clicks);
  const impressions = sumBy(rows, (row) => row.impressions);
  const opportunities = sumBy(rows, (row) => row.nexusOpportunitiesCount);
  return {
    monthKey: first.monthKey,
    weekCode: first.weekCode,
    funnel: first.funnel,
    adSpend,
    adCurrency: first.adCurrency,
    clicks,
    impressions,
    cpc: clicks > 0 ? Math.round((adSpend / clicks) * 10000) / 10000 : null,
    ctr: impressions > 0 ? Math.round((clicks / impressions) * 10000) / 100 : null,
    nexusOpportunitiesCount: opportunities,
    metaLeadsCount: sumNullable(rows.map((row) => row.metaLeadsCount)),
    zerochatsActiveLeads: lastDefined(rows.map((row) => row.zerochatsActiveLeads)),
    totalOperations: sumBy(rows, (row) => row.totalOperations),
    activeSalesCount: sumBy(rows, (row) => row.activeSalesCount),
    cashNewEur,
    cashNewUsd: sumBy(rows, (row) => row.cashNewUsd),
    billedEur: sumBy(rows, (row) => row.billedEur),
    billedUsd: sumBy(rows, (row) => row.billedUsd),
    cpo: opportunities > 0 ? Math.round((adSpend / opportunities) * 100) / 100 : null,
    roas: computeRoas(cashNewEur, adSpend),
  };
}

export function progressBalance100k(summary: Pick<BalanceSummary, "cashNewUsd" | "cashDelayedUsd" | "totalCashUsd" | "goalUsd">): BalanceProgress {
  const split = splitCash(summary.cashNewUsd, summary.cashDelayedUsd);
  const goal = summary.goalUsd > 0 ? summary.goalUsd : 1;
  const total = summary.totalCashUsd || split.total;
  return {
    pctGoal: Math.round((total / goal) * 1000) / 10,
    remainingUsd: Math.max(goal - total, 0),
    newSharePct: (split.cashNew / goal) * 100,
    delayedSharePct: (split.cashDelayed / goal) * 100,
  };
}

export function cashAtrasadoTotals(rows: readonly CashAtrasadoRow[]): {
  eur: number;
  usd: number;
  payments: number;
  clients: number;
} {
  const clients = new Set(rows.map((row) => row.clientName));
  return {
    eur: sumBy(rows, (row) => row.amountEur),
    usd: sumBy(rows, (row) => row.amountUsd),
    payments: rows.length,
    clients: clients.size,
  };
}

export function cerradoWeekSubtotal(rows: readonly CerradoRow[]): {
  count: number;
  excelReceivedEur: number;
  realReceivedEur: number;
  billedEur: number;
  billedUsd: number;
  cohortCollectedEur: number;
  cohortCollectedUsd: number;
  collectedLaterMonthsEur: number;
  collectedLaterMonthsUsd: number;
  cohortPendingEur: number;
} {
  return {
    count: rows.length,
    excelReceivedEur: sumBy(rows, (row) => row.excelReceivedEur),
    realReceivedEur: sumBy(rows, (row) => row.realReceivedEur),
    billedEur: sumBy(rows, (row) => row.billedEur),
    billedUsd: sumBy(rows, (row) => row.billedUsd),
    cohortCollectedEur: sumBy(rows, (row) => row.cohortCollectedEur),
    cohortCollectedUsd: sumBy(rows, (row) => row.cohortCollectedUsd),
    collectedLaterMonthsEur: sumBy(rows, (row) => row.collectedLaterMonthsEur),
    collectedLaterMonthsUsd: sumBy(rows, (row) => row.collectedLaterMonthsUsd),
    cohortPendingEur: sumBy(rows, (row) => row.cohortPendingEur),
  };
}

export function pickLatestMonthKey(monthKeys: readonly string[]): string | null {
  if (monthKeys.length === 0) {
    return null;
  }
  return [...monthKeys].sort().at(-1) ?? null;
}

function sumNullable(values: readonly (number | null)[]): number | null {
  const present = values.filter((value): value is number => value !== null);
  if (present.length === 0) {
    return null;
  }
  return present.reduce((total, value) => total + value, 0);
}

function lastDefined(values: readonly (number | null)[]): number | null {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    if (values[index] !== null) {
      return values[index];
    }
  }
  return null;
}
