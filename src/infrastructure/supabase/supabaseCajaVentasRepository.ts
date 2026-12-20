import type { CajaVentasRepository } from "../../application/caja-ventas/ports";
import type { AppError, CajaVentasSnapshot } from "../../application/caja-ventas/dtos";
import type { ReportingMonth } from "../../domain/caja-ventas/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromMapping, fromPostgrest } from "./errors";
import {
  mapBackendRenewal,
  mapBalanceSummary,
  mapBalanceWeekly,
  mapCashAtrasado,
  mapCerradoCohortMonthly,
  mapCerradoCohortWeekly,
  mapCerradoKpi,
  mapCerradoRow,
  mapCloser,
  mapFunnelCohortMonthly,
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
    ] = await Promise.all([
      this.client.from("reporting_months").select("*").eq("month_key", monthKey).maybeSingle(),
      this.client.from("reporting_weeks").select("*").eq("month_key", monthKey).order("sort_order"),
      this.client.from("closers").select("code, display_name"),
      this.client.from("v_cerrado_kpis").select("*").eq("month_key", monthKey),
      this.client.from("v_cerrado_sales_cohort").select("*").eq("month_key", monthKey),
      this.client.from("v_cerrado_cohort_monthly").select("*").eq("month_key", monthKey).maybeSingle(),
      this.client.from("v_cerrado_cohort_weekly").select("*").eq("month_key", monthKey).order("sort_order"),
      this.client.from("v_funnel_cohort_monthly").select("*").eq("month_key", monthKey),
      this.client.from("v_funnel_cohort_weekly").select("*").eq("month_key", monthKey).order("sort_order"),
      this.client.from("v_funnel_performance").select("*").eq("month_key", monthKey),
      this.client.from("funnel_operations").select("*").eq("month_key", monthKey),
      this.client.from("meta_ads_weekly_metrics").select("*").eq("month_key", monthKey),
      this.client.from("backend_renewals_watch").select("*").eq("month_key", monthKey),
      this.client.from("v_cash_atrasado_detail").select("*").eq("month_key", monthKey),
      this.client.from("v_balance_100k_summary").select("*").eq("month_key", monthKey).maybeSingle(),
      this.client.from("v_balance_100k_weekly").select("*").eq("month_key", monthKey).order("sort_order"),
      this.client.from("v_funnel_mix_monthly").select("*").eq("month_key", monthKey),
      this.client.from("pending_balances").select("*").eq("month_key", monthKey),
      this.client.from("balance_100k_projections").select("*").eq("month_key", monthKey),
      this.client.from("period_notes").select("*").eq("month_key", monthKey).order("sort_order"),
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
    ].find((result) => result.error);
    if (firstError?.error) {
      return err(fromPostgrest(firstError.error.message, firstError.error.code));
    }
    if (!months.data) {
      return err({ code: "not_found", message: `No existe el mes ${monthKey}.` });
    }

    const month = mapReportingMonth(months.data);
    if (!month.ok) return err(fromMapping(month.error));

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

    let summary = null;
    if (balanceSummary.data) {
      const mappedSummary = mapBalanceSummary(balanceSummary.data);
      if (!mappedSummary.ok) {
        return err(fromMapping(mappedSummary.error));
      }
      summary = mappedSummary.value;
    }

    return ok({
      month: month.value,
      weeks: mappedWeeks.ok ? mappedWeeks.value : [],
      closers: mappedClosers.ok ? mappedClosers.value : [],
      cerradoKpis: mappedKpis.ok ? mappedKpis.value : [],
      cerradoRows: mappedCerrado.ok ? mappedCerrado.value : [],
      cerradoCohortMonthly: monthlyCohort,
      cerradoCohortWeekly: mappedCerradoWeekly.ok ? mappedCerradoWeekly.value : [],
      funnelCohortMonthly: mappedFunnelMonthly.ok ? mappedFunnelMonthly.value : [],
      funnelCohortWeekly: mappedFunnelWeekly.ok ? mappedFunnelWeekly.value : [],
      funnelPerformance: mappedPerf.ok ? mappedPerf.value : [],
      funnelOperations: mappedOps.ok ? mappedOps.value : [],
      metaAds: mappedAds.ok ? mappedAds.value : [],
      backendRenewals: mappedRenewals.ok ? mappedRenewals.value : [],
      cashAtrasado: mappedDelayed.ok ? mappedDelayed.value : [],
      balanceSummary: summary,
      balanceWeekly: mappedWeekly.ok ? mappedWeekly.value : [],
      funnelMix: mappedMix.ok ? mappedMix.value : [],
      pendingBalances: mappedPending.ok ? mappedPending.value : [],
      projections: mappedProj.ok ? mappedProj.value : [],
      notes: mappedNotes.ok ? mappedNotes.value : [],
    });
  }
}
