import type {
  AdSpendDaily,
  BackendRenewal,
  BalanceProjection,
  BalanceSummary,
  BalanceWeeklyRow,
  CashAtrasadoRow,
  CerradoCohortMonthly,
  CerradoCohortRange,
  CerradoCohortWeekly,
  CerradoKpiRow,
  CerradoRow,
  Closer,
  FunnelCallsWeeklyRow,
  FunnelCohortMonthly,
  FunnelCohortRange,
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
import type { CloserPerformanceRow } from "../../domain/caja-ventas/closersPerformance";
import type { DateRange } from "../../domain/caja-ventas/dateRange";

export type CajaVentasSnapshot = {
  readonly range: DateRange;
  readonly rangeLabel: string;
  readonly month: ReportingMonth;
  readonly weeks: readonly ReportingWeek[];
  readonly closers: readonly Closer[];
  readonly cerradoKpis: readonly CerradoKpiRow[];
  readonly cerradoRows: readonly CerradoRow[];
  readonly cerradoCohortMonthly: CerradoCohortMonthly | null;
  readonly cerradoCohortWeekly: readonly CerradoCohortWeekly[];
  readonly cerradoRange: CerradoCohortRange | null;
  readonly funnelCohortMonthly: readonly FunnelCohortMonthly[];
  readonly funnelCohortWeekly: readonly FunnelCohortWeekly[];
  readonly funnelRange: readonly FunnelCohortRange[];
  readonly funnelCallsWeekly: readonly FunnelCallsWeeklyRow[];
  readonly adSpendDaily: readonly AdSpendDaily[];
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
  readonly closersPerformance: readonly CloserPerformanceRow[];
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
