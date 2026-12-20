import type {
  BackendRenewal,
  BalanceProjection,
  BalanceSummary,
  BalanceWeeklyRow,
  CashAtrasadoRow,
  CerradoCohortMonthly,
  CerradoCohortWeekly,
  CerradoKpiRow,
  CerradoRow,
  Closer,
  FunnelCohortMonthly,
  FunnelCohortWeekly,
  FunnelMixRow,
  FunnelOperation,
  FunnelPerformanceRow,
  MetaAdsWeek,
  PendingBalance,
  PeriodNote,
  ReportingMonth,
  ReportingWeek,
} from "../../domain/caja-ventas/entities";

export type CajaVentasSnapshot = {
  readonly month: ReportingMonth;
  readonly weeks: readonly ReportingWeek[];
  readonly closers: readonly Closer[];
  readonly cerradoKpis: readonly CerradoKpiRow[];
  readonly cerradoRows: readonly CerradoRow[];
  readonly cerradoCohortMonthly: CerradoCohortMonthly | null;
  readonly cerradoCohortWeekly: readonly CerradoCohortWeekly[];
  readonly funnelCohortMonthly: readonly FunnelCohortMonthly[];
  readonly funnelCohortWeekly: readonly FunnelCohortWeekly[];
  readonly funnelPerformance: readonly FunnelPerformanceRow[];
  readonly funnelOperations: readonly FunnelOperation[];
  readonly metaAds: readonly MetaAdsWeek[];
  readonly backendRenewals: readonly BackendRenewal[];
  readonly cashAtrasado: readonly CashAtrasadoRow[];
  readonly balanceSummary: BalanceSummary | null;
  readonly balanceWeekly: readonly BalanceWeeklyRow[];
  readonly funnelMix: readonly FunnelMixRow[];
  readonly pendingBalances: readonly PendingBalance[];
  readonly projections: readonly BalanceProjection[];
  readonly notes: readonly PeriodNote[];
};

export type AppError = {
  readonly code:
    | "config"
    | "network"
    | "unauthorized"
    | "not_found"
    | "mapping"
    | "unknown";
  readonly message: string;
};
