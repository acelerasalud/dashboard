import type { CajaVentasRepository } from "../../application/caja-ventas/ports";
import type { AppError, CajaVentasSnapshot } from "../../application/caja-ventas/dtos";
import type { ReportingMonth } from "../../domain/caja-ventas/entities";
import {
  formatMonthTitle,
  formatRangeLabel,
  fullMonthRange,
  isDateInRange,
  monthKeysOverlapping,
  type DateRange,
} from "../../domain/caja-ventas/dateRange";
import { FALLBACK_FX_EUR_USD } from "../../domain/caja-ventas/currency";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromMapping, fromPostgrest } from "./errors";
import {
  firstRpcRow,
  mapAdSpendDaily,
  mapBackendRenewal,
  mapBalanceSummary,
  mapBalanceWeekly,
  mapCashAtrasado,
  mapCerradoCohortMonthly,
  mapCerradoCohortRange,
  mapCerradoCohortWeekly,
  mapCerradoKpi,
  mapCerradoRow,
  mapCloser,
  mapCloserPerformance,
  mapFunnelCallsWeekly,
  mapFunnelCohortMonthly,
  mapFunnelCohortRange,
  mapFunnelCohortWeekly,
  mapFunnelMix,
  mapFunnelOperation,
  mapFunnelPerformance,
  mapMany,
  mapMetaAdsWeek,
  mapPendingBalance,
  mapPeriodNote,
  mapProjection,
  mapReportingMonth,
  mapReportingWeek,
} from "./mappers";

function fallbackMonth(monthKey: string): ReportingMonth {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const label = formatMonthTitle(year, month);
  return {
    monthKey,
    label,
    shortLabel: monthKey.slice(5, 7),
    allLabel: label,
    cutoffLabel: null,
    goalUsd: 100000,
    weeklyGoalUsd: 25000,
    fxEurUsd: FALLBACK_FX_EUR_USD,
    daysRemaining: 0,
    excelFileId: "",
    excelTabName: null,
    verificationSummary: null,
    limitationSummary: null,
  };
}

function saleBelongsToRange(
  saleDate: string | null,
  monthKey: string,
  range: DateRange,
  monthKeys: readonly string[],
): boolean {
  if (saleDate) {
    return isDateInRange(saleDate, range);
  }
  return monthKeys.includes(monthKey);
}

export class SupabaseCajaVentasRepository implements CajaVentasRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async listMonths(): Promise<Result<readonly ReportingMonth[], AppError>> {
    const { data, error } = await this.client
      .from("reporting_months")
      .select("*")
      .order("month_key", { ascending: true });
    if (error) {
      return err(fromPostgrest(error.message, error.code));
    }
    const mapped = mapMany(data ?? [], mapReportingMonth, "reporting_months");
    return mapped.ok ? ok(mapped.value) : err(fromMapping(mapped.error));
  }

  async loadMonth(monthKey: string): Promise<Result<CajaVentasSnapshot, AppError>> {
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return err({ code: "mapping", message: `Clave de mes inválida: ${monthKey}` });
    }
    const year = Number(monthKey.slice(0, 4));
    const month = Number(monthKey.slice(5, 7));
    return this.loadRange(fullMonthRange(year, month));
  }

  async loadRange(range: DateRange): Promise<Result<CajaVentasSnapshot, AppError>> {
    const monthKeys = monthKeysOverlapping(range);
    if (monthKeys.length === 0) {
      return err({ code: "mapping", message: `Rango de fechas inválido: ${range.start} – ${range.end}` });
    }
    const primaryMonthKey = range.end.slice(0, 7);

    const [
      months,
      weeks,
      closers,
      cerradoKpis,
      cerradoRows,
      cerradoCohortMonthly,
      cerradoCohortWeekly,
      funnelCohortMonthly,
      funnelCohortWeekly,
      funnelPerformance,
      funnelOperations,
      metaAds,
      backendRenewals,
      cashAtrasado,
      balanceSummary,
      balanceWeekly,
      funnelMix,
      pendingBalances,
      projections,
      notes,
      adSpend,
      cerradoRange,
      funnelRange,
      funnelCallsWeekly,
      closersPerformance,
    ] = await Promise.all([
      this.client.from("reporting_months").select("*").in("month_key", monthKeys).order("month_key"),
      this.client.from("reporting_weeks").select("*").in("month_key", monthKeys).order("sort_order"),
      this.client.from("closers").select("code, display_name"),
      this.client.from("v_cerrado_kpis").select("*").in("month_key", monthKeys),
      this.client.from("v_cerrado_sales_cohort").select("*").in("month_key", monthKeys),
      this.client.from("v_cerrado_cohort_monthly").select("*").eq("month_key", primaryMonthKey).maybeSingle(),
      this.client.from("v_cerrado_cohort_weekly").select("*").in("month_key", monthKeys).order("sort_order"),
      this.client.from("v_funnel_cohort_monthly").select("*").in("month_key", monthKeys),
      this.client.from("v_funnel_cohort_weekly").select("*").in("month_key", monthKeys).order("sort_order"),
      this.client.from("v_funnel_performance").select("*").in("month_key", monthKeys),
      this.client.from("funnel_operations").select("*").in("month_key", monthKeys),
      this.client.from("meta_ads_weekly_metrics").select("*").in("month_key", monthKeys),
      this.client.from("backend_renewals_watch").select("*").in("month_key", monthKeys),
      this.client.from("v_cash_atrasado_detail").select("*").gte("payment_date", range.start).lte("payment_date", range.end),
      this.client.from("v_balance_100k_summary").select("*").eq("month_key", primaryMonthKey).maybeSingle(),
      this.client.from("v_balance_100k_weekly").select("*").in("month_key", monthKeys).order("sort_order"),
      this.client.from("v_funnel_mix_monthly").select("*").in("month_key", monthKeys),
      this.client.from("pending_balances").select("*").in("month_key", monthKeys),
      this.client.from("balance_100k_projections").select("*").in("month_key", monthKeys),
      this.client.from("period_notes").select("*").in("month_key", monthKeys).order("sort_order"),
      this.client.from("ad_spend_daily").select("*").gte("spend_date", range.start).lte("spend_date", range.end),
      this.client.rpc("get_cerrado_cohort_range", { p_start: range.start, p_end: range.end }),
      this.client.rpc("get_funnel_cohort_range", { p_start: range.start, p_end: range.end }),
      this.client.rpc("get_funnel_calls_weekly", { p_start: range.start, p_end: range.end }),
      this.client.rpc("get_closers_performance_range", { p_start: range.start, p_end: range.end }),
    ]);

    const firstError = [
      months,
      weeks,
      closers,
      cerradoKpis,
      cerradoRows,
      cerradoCohortMonthly,
      cerradoCohortWeekly,
      funnelCohortMonthly,
      funnelCohortWeekly,
      funnelPerformance,
      funnelOperations,
      metaAds,
      backendRenewals,
      cashAtrasado,
      balanceSummary,
      balanceWeekly,
      funnelMix,
      pendingBalances,
      projections,
      notes,
      adSpend,
      cerradoRange,
      funnelRange,
      funnelCallsWeekly,
      closersPerformance,
    ].find((result) => result.error);
    if (firstError?.error) {
      return err(fromPostgrest(firstError.error.message, firstError.error.code));
    }

    const mappedMonths = mapMany(months.data ?? [], mapReportingMonth, "reporting_months");
    if (!mappedMonths.ok) return err(fromMapping(mappedMonths.error));
    const month =
      mappedMonths.value.find((item) => item.monthKey === primaryMonthKey) ??
      mappedMonths.value.at(-1) ??
      fallbackMonth(primaryMonthKey);

    const mappedWeeks = mapMany(weeks.data ?? [], mapReportingWeek, "reporting_weeks");
    const mappedClosers = mapMany(closers.data ?? [], mapCloser, "closers");
    const mappedKpis = mapMany(cerradoKpis.data ?? [], mapCerradoKpi, "v_cerrado_kpis");
    const mappedCerrado = mapMany(cerradoRows.data ?? [], mapCerradoRow, "v_cerrado_sales_cohort");
    const mappedCerradoWeekly = mapMany(cerradoCohortWeekly.data ?? [], mapCerradoCohortWeekly, "v_cerrado_cohort_weekly");
    const mappedFunnelMonthly = mapMany(funnelCohortMonthly.data ?? [], mapFunnelCohortMonthly, "v_funnel_cohort_monthly");
    const mappedFunnelWeekly = mapMany(funnelCohortWeekly.data ?? [], mapFunnelCohortWeekly, "v_funnel_cohort_weekly");
    const mappedPerf = mapMany(funnelPerformance.data ?? [], mapFunnelPerformance, "v_funnel_performance");
    const mappedOps = mapMany(funnelOperations.data ?? [], mapFunnelOperation, "funnel_operations");
    const mappedAds = mapMany(metaAds.data ?? [], mapMetaAdsWeek, "meta_ads_weekly_metrics");
    const mappedRenewals = mapMany(backendRenewals.data ?? [], mapBackendRenewal, "backend_renewals_watch");
    const mappedDelayed = mapMany(cashAtrasado.data ?? [], mapCashAtrasado, "v_cash_atrasado_detail");
    const mappedWeekly = mapMany(balanceWeekly.data ?? [], mapBalanceWeekly, "v_balance_100k_weekly");
    const mappedMix = mapMany(funnelMix.data ?? [], mapFunnelMix, "v_funnel_mix_monthly");
    const mappedPending = mapMany(pendingBalances.data ?? [], mapPendingBalance, "pending_balances");
    const mappedProj = mapMany(projections.data ?? [], mapProjection, "balance_100k_projections");
    const mappedNotes = mapMany(notes.data ?? [], mapPeriodNote, "period_notes");
    const mappedSpend = mapMany(adSpend.data ?? [], mapAdSpendDaily, "ad_spend_daily");
    const mappedFunnelRange = mapMany(funnelRange.data ?? [], mapFunnelCohortRange, "get_funnel_cohort_range");
    const mappedCallsWeekly = mapMany(funnelCallsWeekly.data ?? [], mapFunnelCallsWeekly, "get_funnel_calls_weekly");
    const mappedClosersPerformance = mapMany(
      closersPerformance.data ?? [],
      mapCloserPerformance,
      "get_closers_performance_range",
    );

    for (const mapped of [
      mappedWeeks,
      mappedClosers,
      mappedKpis,
      mappedCerrado,
      mappedCerradoWeekly,
      mappedFunnelMonthly,
      mappedFunnelWeekly,
      mappedPerf,
      mappedOps,
      mappedAds,
      mappedRenewals,
      mappedDelayed,
      mappedWeekly,
      mappedMix,
      mappedPending,
      mappedProj,
      mappedNotes,
      mappedSpend,
      mappedFunnelRange,
      mappedCallsWeekly,
      mappedClosersPerformance,
    ]) {
      if (!mapped.ok) {
        return err(fromMapping(mapped.error));
      }
    }

    let monthlyCohort = null;
    if (cerradoCohortMonthly.data) {
      const mappedMonthly = mapCerradoCohortMonthly(cerradoCohortMonthly.data);
      if (!mappedMonthly.ok) {
        return err(fromMapping(mappedMonthly.error));
      }
      monthlyCohort = mappedMonthly.value;
    }

    let rangeCohort = null;
    const cerradoRangeRow = firstRpcRow(cerradoRange.data);
    if (cerradoRangeRow) {
      const mappedRange = mapCerradoCohortRange(cerradoRangeRow);
      if (!mappedRange.ok) {
        return err(fromMapping(mappedRange.error));
      }
      rangeCohort = mappedRange.value;
    }

    let summary = null;
    if (balanceSummary.data) {
      const mappedSummary = mapBalanceSummary(balanceSummary.data);
      if (!mappedSummary.ok) {
        return err(fromMapping(mappedSummary.error));
      }
      summary = mappedSummary.value;
    }

    const cerradoFiltered = (mappedCerrado.ok ? mappedCerrado.value : []).filter((row) =>
      saleBelongsToRange(row.saleDate, row.monthKey, range, monthKeys),
    );
    const operationsFiltered = (mappedOps.ok ? mappedOps.value : []).filter((row) =>
      saleBelongsToRange(row.operationDate, row.monthKey, range, monthKeys),
    );

    return ok({
      range,
      rangeLabel: formatRangeLabel(range),
      month,
      weeks: mappedWeeks.ok ? mappedWeeks.value : [],
      closers: mappedClosers.ok ? mappedClosers.value : [],
      cerradoKpis: mappedKpis.ok ? mappedKpis.value : [],
      cerradoRows: cerradoFiltered,
      cerradoCohortMonthly: monthlyCohort,
      cerradoCohortWeekly: mappedCerradoWeekly.ok ? mappedCerradoWeekly.value : [],
      cerradoRange: rangeCohort,
      funnelCohortMonthly: mappedFunnelMonthly.ok ? mappedFunnelMonthly.value : [],
      funnelCohortWeekly: mappedFunnelWeekly.ok ? mappedFunnelWeekly.value : [],
      funnelRange: mappedFunnelRange.ok ? mappedFunnelRange.value : [],
      funnelCallsWeekly: mappedCallsWeekly.ok ? mappedCallsWeekly.value : [],
      adSpendDaily: mappedSpend.ok ? mappedSpend.value : [],
      funnelPerformance: mappedPerf.ok ? mappedPerf.value : [],
      funnelOperations: operationsFiltered,
      metaAds: mappedAds.ok ? mappedAds.value : [],
      backendRenewals: mappedRenewals.ok ? mappedRenewals.value : [],
      cashAtrasado: mappedDelayed.ok ? mappedDelayed.value : [],
      balanceSummary: summary,
      balanceWeekly: mappedWeekly.ok ? mappedWeekly.value : [],
      funnelMix: mappedMix.ok ? mappedMix.value : [],
      pendingBalances: mappedPending.ok ? mappedPending.value : [],
      projections: mappedProj.ok ? mappedProj.value : [],
      notes: mappedNotes.ok ? mappedNotes.value : [],
      closersPerformance: mappedClosersPerformance.ok ? mappedClosersPerformance.value : [],
    });
  }
}
