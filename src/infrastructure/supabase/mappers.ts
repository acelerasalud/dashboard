import {
  BADGE_TONES,
  DASHBOARD_ROLES,
  FUNNELS,
  RECONCILIATION_STATUSES,
  SUBTABS,
  WEEK_CODES,
  type AdSpendDaily,
  type BackendRenewal,
  type BadgeTone,
  type BalanceProjection,
  type BalanceSummary,
  type BalanceWeeklyRow,
  type CashAtrasadoRow,
  type CerradoCohortMonthly,
  type CerradoCohortRange,
  type CerradoCohortWeekly,
  type CerradoKpiRow,
  type CerradoRow,
  type Closer,
  type DashboardRole,
  type DashboardUser,
  type FunnelCallsWeeklyRow,
  type FunnelCohortMonthly,
  type FunnelCohortRange,
  type FunnelCohortWeekly,
  type FunnelMixRow,
  type FunnelOperation,
  type FunnelPerformanceRow,
  type FunnelType,
  type MetaAdsWeek,
  type PendingBalance,
  type PeriodNote,
  type ReconciliationStatus,
  type ReportingMonth,
  type ReportingWeek,
  type SubtabCode,
  type WeekCode,
} from "../../domain/caja-ventas/entities";
import {
  CLOSER_FUNNELS,
  MAIN_CLOSER_CODES,
  closerDisplayName,
  computeCloseRatePct,
  type CloserFunnel,
  type CloserPerformanceRow,
  type MainCloserCode,
} from "../../domain/caja-ventas/closersPerformance";
import { err, ok, type Result } from "../../domain/shared/Result";

export type MappingError = {
  readonly code: "mapping";
  readonly message: string;
};

type Row = Record<string, unknown>;

export function asNumber(value: unknown, field: string): Result<number, MappingError> {
  if (typeof value === "number" && Number.isFinite(value)) {
    return ok(value);
  }
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return ok(Number(value));
  }
  return err({ code: "mapping", message: `Campo numérico inválido: ${field}` });
}

export function asNumberOrNull(value: unknown, field: string): Result<number | null, MappingError> {
  if (value === null || value === undefined || value === "") {
    return ok(null);
  }
  return asNumber(value, field);
}

export function asString(value: unknown, field: string): Result<string, MappingError> {
  if (typeof value === "string") {
    return ok(value);
  }
  return err({ code: "mapping", message: `Campo de texto inválido: ${field}` });
}

export function asStringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function asBoolean(value: unknown, field: string): Result<boolean, MappingError> {
  if (typeof value === "boolean") {
    return ok(value);
  }
  return err({ code: "mapping", message: `Campo booleano inválido: ${field}` });
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], field: string): Result<T, MappingError> {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) {
    return ok(value as T);
  }
  return err({ code: "mapping", message: `Valor no permitido en ${field}: ${String(value)}` });
}

function requireRow(value: unknown, label: string): Result<Row, MappingError> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return ok(value as Row);
  }
  return err({ code: "mapping", message: `Fila inválida en ${label}` });
}

export function mapReportingMonth(input: unknown): Result<ReportingMonth, MappingError> {
  const row = requireRow(input, "reporting_months");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const label = asString(row.value.label, "label");
  const shortLabel = asString(row.value.short_label, "short_label");
  const allLabel = asString(row.value.all_label, "all_label");
  const goalUsd = asNumber(row.value.goal_usd, "goal_usd");
  const weeklyGoalUsd = asNumber(row.value.weekly_goal_usd, "weekly_goal_usd");
  const fx = asNumber(row.value.fx_eur_usd, "fx_eur_usd");
  const days = asNumber(row.value.days_remaining, "days_remaining");
  const excelFileId = asString(row.value.excel_file_id, "excel_file_id");
  if (!monthKey.ok) return monthKey;
  if (!label.ok) return label;
  if (!shortLabel.ok) return shortLabel;
  if (!allLabel.ok) return allLabel;
  if (!goalUsd.ok) return goalUsd;
  if (!weeklyGoalUsd.ok) return weeklyGoalUsd;
  if (!fx.ok) return fx;
  if (!days.ok) return days;
  if (!excelFileId.ok) return excelFileId;
  return ok({
    monthKey: monthKey.value,
    label: label.value,
    shortLabel: shortLabel.value,
    allLabel: allLabel.value,
    cutoffLabel: asStringOrNull(row.value.cutoff_label),
    goalUsd: goalUsd.value,
    weeklyGoalUsd: weeklyGoalUsd.value,
    fxEurUsd: fx.value,
    daysRemaining: days.value,
    excelFileId: excelFileId.value,
    excelTabName: asStringOrNull(row.value.excel_tab_name),
    verificationSummary: asStringOrNull(row.value.verification_summary),
    limitationSummary: asStringOrNull(row.value.limitation_summary),
  });
}

export function reportingMonthToPersistence(month: ReportingMonth): Record<string, unknown> {
  return {
    month_key: month.monthKey,
    label: month.label,
    short_label: month.shortLabel,
    all_label: month.allLabel,
    cutoff_label: month.cutoffLabel,
    goal_usd: month.goalUsd,
    weekly_goal_usd: month.weeklyGoalUsd,
    fx_eur_usd: month.fxEurUsd,
    days_remaining: month.daysRemaining,
    excel_file_id: month.excelFileId,
    excel_tab_name: month.excelTabName,
    verification_summary: month.verificationSummary,
    limitation_summary: month.limitationSummary,
  };
}

export function mapReportingWeek(input: unknown): Result<ReportingWeek, MappingError> {
  const row = requireRow(input, "reporting_weeks");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const label = asString(row.value.label, "label");
  const groupLabel = asString(row.value.group_label, "group_label");
  const isForecast = asBoolean(row.value.is_forecast, "is_forecast");
  const goalUsd = asNumber(row.value.goal_usd, "goal_usd");
  const sortOrder = asNumber(row.value.sort_order, "sort_order");
  if (!monthKey.ok) return monthKey;
  if (!weekCode.ok) return weekCode;
  if (!label.ok) return label;
  if (!groupLabel.ok) return groupLabel;
  if (!isForecast.ok) return isForecast;
  if (!goalUsd.ok) return goalUsd;
  if (!sortOrder.ok) return sortOrder;
  return ok({
    monthKey: monthKey.value,
    weekCode: weekCode.value,
    label: label.value,
    groupLabel: groupLabel.value,
    isForecast: isForecast.value,
    goalUsd: goalUsd.value,
    sortOrder: sortOrder.value,
  });
}

export function mapCerradoKpi(input: unknown): Result<CerradoKpiRow, MappingError> {
  const row = requireRow(input, "v_cerrado_kpis");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  if (!monthKey.ok) return monthKey;
  if (!weekCode.ok) return weekCode;
  const numbers = [
    "total_rows",
    "rows_encaja",
    "rows_alert",
    "excel_received_eur",
    "excel_billed_eur",
    "real_received_current_month_eur",
    "real_received_current_month_usd",
    "excel_prev_month_colados_eur",
    "sin_cobro_confirmado_eur",
    "billed_eur",
    "billed_usd",
  ] as const;
  const parsed: Record<string, number> = {};
  for (const field of numbers) {
    const value = asNumber(row.value[field], field);
    if (!value.ok) return value;
    parsed[field] = value.value;
  }
  return ok({
    monthKey: monthKey.value,
    weekCode: weekCode.value,
    totalRows: parsed.total_rows,
    rowsEncaja: parsed.rows_encaja,
    rowsAlert: parsed.rows_alert,
    excelReceivedEur: parsed.excel_received_eur,
    excelBilledEur: parsed.excel_billed_eur,
    realReceivedCurrentMonthEur: parsed.real_received_current_month_eur,
    realReceivedCurrentMonthUsd: parsed.real_received_current_month_usd,
    excelPrevMonthColadosEur: parsed.excel_prev_month_colados_eur,
    sinCobroConfirmadoEur: parsed.sin_cobro_confirmado_eur,
    billedEur: parsed.billed_eur,
    billedUsd: parsed.billed_usd,
  });
}

export function mapCerradoRow(input: unknown): Result<CerradoRow, MappingError> {
  const row = requireRow(input, "cerrado_reconciliations");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const inExcel = asBoolean(row.value.in_excel, "in_excel");
  const clientName = asString(row.value.client_name, "client_name");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  const billed = asNumber(row.value.billed_eur, "billed_eur");
  const billedUsd = asNumberOrNull(row.value.billed_usd, "billed_usd");
  const cohortCollected = asNumberOrNull(row.value.cohort_collected_eur, "cohort_collected_eur");
  const realReceived = asNumberOrNull(row.value.real_received_eur, "real_received_eur");
  const status = asEnum(row.value.reconciliation_status, RECONCILIATION_STATUSES, "reconciliation_status");
  const tone = asEnum(row.value.status_badge_tone, BADGE_TONES, "status_badge_tone");
  const statusLabel = asString(row.value.status_label, "status_label");
  const moved = asBoolean(row.value.moved_to_delayed_cash, "moved_to_delayed_cash");
  const excelReceived = asNumberOrNull(row.value.excel_received_eur, "excel_received_eur");
  const excelBilled = asNumberOrNull(row.value.excel_billed_eur, "excel_billed_eur");
  for (const result of [id, monthKey, weekCode, inExcel, clientName, funnel, billed, billedUsd, cohortCollected, realReceived, status, tone, statusLabel, moved, excelReceived, excelBilled]) {
    if (!result.ok) return result;
  }
  const collectedEur = (cohortCollected as { value: number | null }).value ?? (realReceived as { value: number | null }).value;
  if (collectedEur === null) {
    return err({ code: "mapping", message: "Campo numérico inválido: cohort_collected_eur" });
  }
  const collectedUsd = asNumberOrNull(row.value.cohort_collected_usd, "cohort_collected_usd");
  const sameMonth = asNumberOrNull(row.value.collected_same_month_eur, "collected_same_month_eur");
  const laterEur = asNumberOrNull(row.value.collected_later_months_eur, "collected_later_months_eur");
  const laterUsd = asNumberOrNull(row.value.collected_later_months_usd, "collected_later_months_usd");
  const pending = asNumberOrNull(row.value.cohort_pending_eur, "cohort_pending_eur");
  const linked = asNumberOrNull(row.value.linked_payments_count, "linked_payments_count");
  for (const result of [collectedUsd, sameMonth, laterEur, laterUsd, pending, linked]) {
    if (!result.ok) return result;
  }
  const billedEur = (billed as { value: number }).value;
  return ok({
    id: (id as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    weekCode: (weekCode as { value: WeekCode }).value,
    inExcel: (inExcel as { value: boolean }).value,
    excelRawName: asStringOrNull(row.value.excel_raw_name),
    clientName: (clientName as { value: string }).value,
    funnel: (funnel as { value: FunnelType }).value,
    funnelLabel: asStringOrNull(row.value.funnel_label),
    closerLabel: asStringOrNull(row.value.closer_label),
    saleDate: asStringOrNull(row.value.sale_date),
    saleDateLabel: asStringOrNull(row.value.sale_date_label),
    excelReceivedEur: (excelReceived as { value: number | null }).value,
    excelBilledEur: (excelBilled as { value: number | null }).value,
    excelBilledLabel: asStringOrNull(row.value.excel_billed_label),
    realReceivedEur: collectedEur,
    billedEur,
    billedUsd: (billedUsd as { value: number | null }).value,
    reconciliationStatus: (status as { value: ReconciliationStatus }).value,
    statusBadgeTone: (tone as { value: BadgeTone }).value,
    statusLabel: (statusLabel as { value: string }).value,
    movedToDelayedCash: (moved as { value: boolean }).value,
    verificationNote: asStringOrNull(row.value.verification_note),
    linkedPaymentsCount: (linked as { value: number | null }).value ?? 0,
    cohortCollectedEur: collectedEur,
    cohortCollectedUsd: (collectedUsd as { value: number | null }).value ?? 0,
    collectedSameMonthEur: (sameMonth as { value: number | null }).value ?? collectedEur,
    collectedLaterMonthsEur: (laterEur as { value: number | null }).value ?? 0,
    collectedLaterMonthsUsd: (laterUsd as { value: number | null }).value ?? 0,
    cohortPendingEur: (pending as { value: number | null }).value ?? Math.max(billedEur - collectedEur, 0),
    lastPaymentDate: asStringOrNull(row.value.last_payment_date),
  });
}

export function mapFunnelPerformance(input: unknown): Result<FunnelPerformanceRow, MappingError> {
  const row = requireRow(input, "v_funnel_performance");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  const adSpend = asNumber(row.value.ad_spend, "ad_spend");
  const clicks = asNumber(row.value.clicks, "clicks");
  const impressions = asNumber(row.value.impressions, "impressions");
  const opps = asNumber(row.value.nexus_opportunities_count, "nexus_opportunities_count");
  const totalOps = asNumber(row.value.total_operations, "total_operations");
  const sales = asNumber(row.value.active_sales_count, "active_sales_count");
  const cashEur = asNumber(row.value.cash_new_eur, "cash_new_eur");
  const cashUsd = asNumber(row.value.cash_new_usd, "cash_new_usd");
  const billedEur = asNumber(row.value.billed_eur, "billed_eur");
  const billedUsd = asNumber(row.value.billed_usd, "billed_usd");
  const cpc = asNumberOrNull(row.value.cpc, "cpc");
  const ctr = asNumberOrNull(row.value.ctr, "ctr");
  const cpo = asNumberOrNull(row.value.cpo, "cpo");
  const roas = asNumberOrNull(row.value.roas, "roas");
  const metaLeads = asNumberOrNull(row.value.meta_leads_count, "meta_leads_count");
  const zero = asNumberOrNull(row.value.zerochats_active_leads, "zerochats_active_leads");
  const currency = row.value.ad_currency === "USD" ? "USD" : "EUR";
  for (const result of [monthKey, weekCode, funnel, adSpend, clicks, impressions, opps, totalOps, sales, cashEur, cashUsd, billedEur, billedUsd, cpc, ctr, cpo, roas, metaLeads, zero]) {
    if (!result.ok) return result;
  }
  return ok({
    monthKey: (monthKey as { value: string }).value,
    weekCode: (weekCode as { value: WeekCode }).value,
    funnel: (funnel as { value: FunnelType }).value,
    adSpend: (adSpend as { value: number }).value,
    adCurrency: currency,
    clicks: (clicks as { value: number }).value,
    impressions: (impressions as { value: number }).value,
    cpc: (cpc as { value: number | null }).value,
    ctr: (ctr as { value: number | null }).value,
    nexusOpportunitiesCount: (opps as { value: number }).value,
    metaLeadsCount: (metaLeads as { value: number | null }).value,
    zerochatsActiveLeads: (zero as { value: number | null }).value,
    totalOperations: (totalOps as { value: number }).value,
    activeSalesCount: (sales as { value: number }).value,
    cashNewEur: (cashEur as { value: number }).value,
    cashNewUsd: (cashUsd as { value: number }).value,
    billedEur: (billedEur as { value: number }).value,
    billedUsd: (billedUsd as { value: number }).value,
    cpo: (cpo as { value: number | null }).value,
    roas: (roas as { value: number | null }).value,
  });
}

export function mapFunnelOperation(input: unknown): Result<FunnelOperation, MappingError> {
  const row = requireRow(input, "funnel_operations");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  const clientName = asString(row.value.client_name, "client_name");
  const statusLabel = asString(row.value.status_label, "status_label");
  const tone = asEnum(row.value.status_badge_tone, BADGE_TONES, "status_badge_tone");
  const cashEur = asNumber(row.value.cash_new_eur, "cash_new_eur");
  const cashUsd = asNumber(row.value.cash_new_usd, "cash_new_usd");
  const billedEur = asNumber(row.value.billed_eur, "billed_eur");
  const billedUsd = asNumber(row.value.billed_usd, "billed_usd");
  const excluded = asBoolean(row.value.excluded_from_funnel_cash, "excluded_from_funnel_cash");
  const excludedNote = asNumberOrNull(row.value.excluded_cash_note_eur, "excluded_cash_note_eur");
  for (const result of [id, monthKey, weekCode, funnel, clientName, statusLabel, tone, cashEur, cashUsd, billedEur, billedUsd, excluded, excludedNote]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    weekCode: (weekCode as { value: WeekCode }).value,
    funnel: (funnel as { value: FunnelType }).value,
    clientName: (clientName as { value: string }).value,
    closerLabel: asStringOrNull(row.value.closer_label),
    operationDate: asStringOrNull(row.value.operation_date),
    operationDateLabel: asStringOrNull(row.value.operation_date_label),
    operationType: asStringOrNull(row.value.operation_type),
    statusLabel: (statusLabel as { value: string }).value,
    statusBadgeTone: (tone as { value: BadgeTone }).value,
    cashNewEur: (cashEur as { value: number }).value,
    cashNewUsd: (cashUsd as { value: number }).value,
    billedEur: (billedEur as { value: number }).value,
    billedUsd: (billedUsd as { value: number }).value,
    excludedFromFunnelCash: (excluded as { value: boolean }).value,
    excludedCashNoteEur: (excludedNote as { value: number | null }).value,
    sourceTag: asStringOrNull(row.value.source_tag),
    note: asStringOrNull(row.value.note),
  });
}

export function mapMetaAdsWeek(input: unknown): Result<MetaAdsWeek, MappingError> {
  const row = requireRow(input, "meta_ads_weekly_metrics");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  const campaignCount = asNumber(row.value.campaign_count, "campaign_count");
  const spend = asNumber(row.value.spend, "spend");
  const clicks = asNumber(row.value.clicks, "clicks");
  const impressions = asNumber(row.value.impressions, "impressions");
  const opps = asNumber(row.value.nexus_opportunities_count, "nexus_opportunities_count");
  const cpc = asNumberOrNull(row.value.cpc, "cpc");
  const ctr = asNumberOrNull(row.value.ctr, "ctr");
  const zero = asNumberOrNull(row.value.zerochats_active_leads, "zerochats_active_leads");
  for (const result of [monthKey, weekCode, funnel, campaignCount, spend, clicks, impressions, opps, cpc, ctr, zero]) {
    if (!result.ok) return result;
  }
  return ok({
    monthKey: (monthKey as { value: string }).value,
    weekCode: (weekCode as { value: WeekCode }).value,
    funnel: (funnel as { value: FunnelType }).value,
    campaignSummary: asStringOrNull(row.value.campaign_summary),
    campaignCount: (campaignCount as { value: number }).value,
    spend: (spend as { value: number }).value,
    clicks: (clicks as { value: number }).value,
    impressions: (impressions as { value: number }).value,
    cpc: (cpc as { value: number | null }).value,
    ctr: (ctr as { value: number | null }).value,
    nexusOpportunitiesCount: (opps as { value: number }).value,
    zerochatsActiveLeads: (zero as { value: number | null }).value,
  });
}

export function mapBackendRenewal(input: unknown): Result<BackendRenewal, MappingError> {
  const row = requireRow(input, "backend_renewals_watch");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const monthKey = asString(row.value.month_key, "month_key");
  const clientName = asString(row.value.client_name, "client_name");
  const status = asString(row.value.renewal_status, "renewal_status");
  const ticket = asNumber(row.value.expected_ticket_eur, "expected_ticket_eur");
  const probability = asNumber(row.value.close_probability, "close_probability");
  for (const result of [id, monthKey, clientName, status, ticket, probability]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    clientName: (clientName as { value: string }).value,
    programName: asStringOrNull(row.value.program_name),
    renewalStatus: (status as { value: string }).value,
    expiryDate: asStringOrNull(row.value.expiry_date),
    expectedTicketEur: (ticket as { value: number }).value,
    closeProbability: (probability as { value: number }).value,
    note: asStringOrNull(row.value.note),
  });
}

export function mapCashAtrasado(input: unknown): Result<CashAtrasadoRow, MappingError> {
  const row = requireRow(input, "v_cash_atrasado_detail");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const paymentDate = asString(row.value.payment_date, "payment_date");
  const clientName = asString(row.value.client_name, "client_name");
  const platform = asString(row.value.platform, "platform");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  const closer = asString(row.value.closer_display, "closer_display");
  const eur = asNumber(row.value.amount_eur, "amount_eur");
  const usd = asNumber(row.value.amount_usd, "amount_usd");
  for (const result of [id, monthKey, weekCode, paymentDate, clientName, platform, funnel, closer, eur, usd]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    weekCode: (weekCode as { value: WeekCode }).value,
    paymentDate: (paymentDate as { value: string }).value,
    originalCloseDate: asStringOrNull(row.value.original_close_date),
    originalCloseMonth: asStringOrNull(row.value.original_close_month),
    clientName: (clientName as { value: string }).value,
    programName: asStringOrNull(row.value.program_name),
    nexusOpportunityId: asStringOrNull(row.value.nexus_opportunity_id),
    nexusIdNote: asStringOrNull(row.value.nexus_id_note),
    platform: (platform as { value: string }).value,
    externalPaymentId: asStringOrNull(row.value.external_payment_id),
    referenceNote: asStringOrNull(row.value.reference_note),
    funnel: (funnel as { value: FunnelType }).value,
    closerDisplay: (closer as { value: string }).value,
    amountEur: (eur as { value: number }).value,
    amountUsd: (usd as { value: number }).value,
  });
}

export function mapBalanceWeekly(input: unknown): Result<BalanceWeeklyRow, MappingError> {
  const row = requireRow(input, "v_balance_100k_weekly");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const weekLabel = asString(row.value.week_label, "week_label");
  const groupLabel = asString(row.value.group_label, "group_label");
  const isForecast = asBoolean(row.value.is_forecast, "is_forecast");
  const fields = [
    "sort_order",
    "week_goal_usd",
    "cash_new_funnels_usd",
    "cash_new_backend_usd",
    "cash_delayed_usd",
    "total_cash_usd",
    "diff_vs_goal_usd",
    "pct_vs_week_goal",
    "billed_usd",
    "sales_count",
  ] as const;
  if (!monthKey.ok) return monthKey;
  if (!weekCode.ok) return weekCode;
  if (!weekLabel.ok) return weekLabel;
  if (!groupLabel.ok) return groupLabel;
  if (!isForecast.ok) return isForecast;
  const parsed: Record<string, number> = {};
  for (const field of fields) {
    const value = asNumber(row.value[field], field);
    if (!value.ok) return value;
    parsed[field] = value.value;
  }
  return ok({
    monthKey: monthKey.value,
    weekCode: weekCode.value,
    weekLabel: weekLabel.value,
    groupLabel: groupLabel.value,
    isForecast: isForecast.value,
    sortOrder: parsed.sort_order,
    weekGoalUsd: parsed.week_goal_usd,
    cashNewFunnelsUsd: parsed.cash_new_funnels_usd,
    cashNewBackendUsd: parsed.cash_new_backend_usd,
    cashDelayedUsd: parsed.cash_delayed_usd,
    totalCashUsd: parsed.total_cash_usd,
    diffVsGoalUsd: parsed.diff_vs_goal_usd,
    pctVsWeekGoal: parsed.pct_vs_week_goal,
    billedUsd: parsed.billed_usd,
    salesCount: parsed.sales_count,
  });
}

export function mapBalanceSummary(input: unknown): Result<BalanceSummary, MappingError> {
  const row = requireRow(input, "v_balance_100k_summary");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const label = asString(row.value.label, "label");
  if (!monthKey.ok) return monthKey;
  if (!label.ok) return label;
  const required = [
    "goal_usd",
    "weekly_goal_usd",
    "days_remaining",
    "cash_new_usd",
    "cash_delayed_usd",
    "total_cash_usd",
    "remaining_to_goal_usd",
    "pct_goal",
    "cash_delayed_eur",
    "delayed_payments_count",
    "delayed_clients_count",
    "total_ad_spend_eur",
    "acquisition_cash_new_eur",
    "pending_balances_eur",
    "pending_balances_usd",
    "next_week_new_money_usd",
    "seguimiento_potential_usd",
    "renewals_potential_usd",
  ] as const;
  const parsed: Record<string, number> = {};
  for (const field of required) {
    const value = asNumber(row.value[field], field);
    if (!value.ok) return value;
    parsed[field] = value.value;
  }
  const globalRoas = asNumberOrNull(row.value.global_roas, "global_roas");
  if (!globalRoas.ok) return globalRoas;
  return ok({
    monthKey: monthKey.value,
    label: label.value,
    cutoffLabel: asStringOrNull(row.value.cutoff_label),
    goalUsd: parsed.goal_usd,
    weeklyGoalUsd: parsed.weekly_goal_usd,
    daysRemaining: parsed.days_remaining,
    cashNewUsd: parsed.cash_new_usd,
    cashDelayedUsd: parsed.cash_delayed_usd,
    totalCashUsd: parsed.total_cash_usd,
    remainingToGoalUsd: parsed.remaining_to_goal_usd,
    pctGoal: parsed.pct_goal,
    cashDelayedEur: parsed.cash_delayed_eur,
    delayedPaymentsCount: parsed.delayed_payments_count,
    delayedClientsCount: parsed.delayed_clients_count,
    totalAdSpendEur: parsed.total_ad_spend_eur,
    acquisitionCashNewEur: parsed.acquisition_cash_new_eur,
    globalRoas: globalRoas.value,
    pendingBalancesEur: parsed.pending_balances_eur,
    pendingBalancesUsd: parsed.pending_balances_usd,
    nextWeekNewMoneyUsd: parsed.next_week_new_money_usd,
    seguimientoPotentialUsd: parsed.seguimiento_potential_usd,
    renewalsPotentialUsd: parsed.renewals_potential_usd,
    verificationSummary: asStringOrNull(row.value.verification_summary),
    limitationSummary: asStringOrNull(row.value.limitation_summary),
  });
}

export function mapFunnelMix(input: unknown): Result<FunnelMixRow, MappingError> {
  const row = requireRow(input, "v_funnel_mix_monthly");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  const total = asNumber(row.value.total_usd, "total_usd");
  const neu = asNumber(row.value.new_cash_usd, "new_cash_usd");
  const delayed = asNumber(row.value.delayed_cash_usd, "delayed_cash_usd");
  const pct = asNumber(row.value.pct_share, "pct_share");
  for (const result of [monthKey, funnel, total, neu, delayed, pct]) {
    if (!result.ok) return result;
  }
  return ok({
    monthKey: (monthKey as { value: string }).value,
    funnel: (funnel as { value: FunnelType }).value,
    totalUsd: (total as { value: number }).value,
    newCashUsd: (neu as { value: number }).value,
    delayedCashUsd: (delayed as { value: number }).value,
    pctShare: (pct as { value: number }).value,
  });
}

export function mapPendingBalance(input: unknown): Result<PendingBalance, MappingError> {
  const row = requireRow(input, "pending_balances");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const monthKey = asString(row.value.month_key, "month_key");
  const clientName = asString(row.value.client_name, "client_name");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  const pendingEur = asNumber(row.value.pending_eur, "pending_eur");
  const pendingUsd = asNumberOrNull(row.value.pending_usd, "pending_usd");
  const status = asString(row.value.status, "status");
  for (const result of [id, monthKey, clientName, funnel, pendingEur, pendingUsd, status]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    clientName: (clientName as { value: string }).value,
    funnel: (funnel as { value: FunnelType }).value,
    pendingEur: (pendingEur as { value: number }).value,
    pendingUsd: (pendingUsd as { value: number | null }).value,
    dueLabel: asStringOrNull(row.value.due_label),
    status: (status as { value: string }).value,
    note: asStringOrNull(row.value.note),
  });
}

export function mapProjection(input: unknown): Result<BalanceProjection, MappingError> {
  const row = requireRow(input, "balance_100k_projections");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const category = asString(row.value.category, "category");
  const label = asString(row.value.label, "label");
  const unitCount = asNumber(row.value.unit_count, "unit_count");
  const closeRate = asNumber(row.value.close_rate, "close_rate");
  const ticket = asNumber(row.value.avg_ticket_usd, "avg_ticket_usd");
  const projected = asNumber(row.value.projected_usd, "projected_usd");
  for (const result of [id, monthKey, weekCode, category, label, unitCount, closeRate, ticket, projected]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    weekCode: (weekCode as { value: WeekCode }).value,
    category: (category as { value: string }).value,
    label: (label as { value: string }).value,
    unitCount: (unitCount as { value: number }).value,
    closeRate: (closeRate as { value: number }).value,
    avgTicketUsd: (ticket as { value: number }).value,
    projectedUsd: (projected as { value: number }).value,
    detailNote: asStringOrNull(row.value.detail_note),
  });
}

export function mapPeriodNote(input: unknown): Result<PeriodNote, MappingError> {
  const row = requireRow(input, "period_notes");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const monthKey = asString(row.value.month_key, "month_key");
  const subtab = asEnum(row.value.subtab, SUBTABS, "subtab");
  const noteType = asString(row.value.note_type, "note_type");
  const body = asString(row.value.body, "body");
  const sortOrder = asNumber(row.value.sort_order, "sort_order");
  for (const result of [id, monthKey, subtab, noteType, body, sortOrder]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    subtab: (subtab as { value: SubtabCode }).value,
    noteType: (noteType as { value: string }).value,
    title: asStringOrNull(row.value.title),
    body: (body as { value: string }).value,
    sortOrder: (sortOrder as { value: number }).value,
  });
}

export function mapCloser(input: unknown): Result<Closer, MappingError> {
  const row = requireRow(input, "closers");
  if (!row.ok) return row;
  const code = asString(row.value.code, "code");
  const displayName = asString(row.value.display_name, "display_name");
  if (!code.ok) return code;
  if (!displayName.ok) return displayName;
  return ok({ code: code.value, displayName: displayName.value });
}

export function mapDashboardUser(input: unknown): Result<DashboardUser, MappingError> {
  const row = requireRow(input, "dashboard_users");
  if (!row.ok) return row;
  const userId = asString(row.value.user_id, "user_id");
  const email = asString(row.value.email, "email");
  const fullName = asString(row.value.full_name, "full_name");
  const role = asEnum(row.value.role, DASHBOARD_ROLES, "role");
  const isActive = asBoolean(row.value.is_active, "is_active");
  for (const result of [userId, email, fullName, role, isActive]) {
    if (!result.ok) return result;
  }
  return ok({
    userId: (userId as { value: string }).value,
    email: (email as { value: string }).value,
    fullName: (fullName as { value: string }).value,
    role: (role as { value: DashboardRole }).value,
    isActive: (isActive as { value: boolean }).value,
  });
}

function parseNumberFields(
  row: Row,
  fields: readonly string[],
): Result<Record<string, number>, MappingError> {
  const parsed: Record<string, number> = {};
  for (const field of fields) {
    const value = asNumber(row[field], field);
    if (!value.ok) return value;
    parsed[field] = value.value;
  }
  return ok(parsed);
}

export function mapCerradoCohortMonthly(input: unknown): Result<CerradoCohortMonthly, MappingError> {
  const row = requireRow(input, "v_cerrado_cohort_monthly");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  if (!monthKey.ok) return monthKey;
  const parsed = parseNumberFields(row.value, [
    "sales_rows",
    "facturado_eur",
    "facturado_usd",
    "recolectado_de_lo_facturado_eur",
    "recolectado_de_lo_facturado_usd",
    "recolectado_en_mismo_mes_eur",
    "recolectado_meses_posteriores_eur",
    "recolectado_meses_posteriores_usd",
    "recibido_de_anteriores_eur",
    "recibido_de_anteriores_usd",
    "pendiente_de_lo_facturado_eur",
  ]);
  if (!parsed.ok) return parsed;
  return ok({
    monthKey: monthKey.value,
    salesRows: parsed.value.sales_rows,
    facturadoEur: parsed.value.facturado_eur,
    facturadoUsd: parsed.value.facturado_usd,
    recolectadoDeLoFacturadoEur: parsed.value.recolectado_de_lo_facturado_eur,
    recolectadoDeLoFacturadoUsd: parsed.value.recolectado_de_lo_facturado_usd,
    recolectadoEnMismoMesEur: parsed.value.recolectado_en_mismo_mes_eur,
    recolectadoMesesPosterioresEur: parsed.value.recolectado_meses_posteriores_eur,
    recolectadoMesesPosterioresUsd: parsed.value.recolectado_meses_posteriores_usd,
    recibidoDeAnterioresEur: parsed.value.recibido_de_anteriores_eur,
    recibidoDeAnterioresUsd: parsed.value.recibido_de_anteriores_usd,
    pendienteDeLoFacturadoEur: parsed.value.pendiente_de_lo_facturado_eur,
  });
}

export function mapCerradoCohortWeekly(input: unknown): Result<CerradoCohortWeekly, MappingError> {
  const row = requireRow(input, "v_cerrado_cohort_weekly");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  if (!monthKey.ok) return monthKey;
  if (!weekCode.ok) return weekCode;
  const parsed = parseNumberFields(row.value, [
    "sort_order",
    "sales_rows",
    "facturado_eur",
    "facturado_usd",
    "recolectado_de_lo_facturado_eur",
    "recolectado_de_lo_facturado_usd",
    "recibido_de_anteriores_eur",
    "recibido_de_anteriores_usd",
    "pendiente_de_lo_facturado_eur",
  ]);
  if (!parsed.ok) return parsed;
  return ok({
    monthKey: monthKey.value,
    weekCode: weekCode.value,
    sortOrder: parsed.value.sort_order,
    salesRows: parsed.value.sales_rows,
    facturadoEur: parsed.value.facturado_eur,
    facturadoUsd: parsed.value.facturado_usd,
    recolectadoDeLoFacturadoEur: parsed.value.recolectado_de_lo_facturado_eur,
    recolectadoDeLoFacturadoUsd: parsed.value.recolectado_de_lo_facturado_usd,
    recibidoDeAnterioresEur: parsed.value.recibido_de_anteriores_eur,
    recibidoDeAnterioresUsd: parsed.value.recibido_de_anteriores_usd,
    pendienteDeLoFacturadoEur: parsed.value.pendiente_de_lo_facturado_eur,
  });
}

export function mapFunnelCohortMonthly(input: unknown): Result<FunnelCohortMonthly, MappingError> {
  const row = requireRow(input, "v_funnel_cohort_monthly");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  if (!monthKey.ok) return monthKey;
  if (!funnel.ok) return funnel;
  const parsed = parseNumberFields(row.value, [
    "dinero_invertido_eur",
    "facturado_eur",
    "facturado_usd",
    "recolectado_de_lo_facturado_eur",
    "recolectado_de_lo_facturado_usd",
    "recolectado_meses_posteriores_eur",
    "recibido_de_anteriores_eur",
    "recibido_de_anteriores_usd",
    "active_sales_count",
    "clicks",
    "impressions",
    "nexus_opportunities_count",
  ]);
  if (!parsed.ok) return parsed;
  const roasFacturado = asNumberOrNull(row.value.roas_facturado, "roas_facturado");
  const cashRoas = asNumberOrNull(row.value.cash_collected_roas, "cash_collected_roas");
  if (!roasFacturado.ok) return roasFacturado;
  if (!cashRoas.ok) return cashRoas;
  return ok({
    monthKey: monthKey.value,
    funnel: funnel.value,
    dineroInvertidoEur: parsed.value.dinero_invertido_eur,
    facturadoEur: parsed.value.facturado_eur,
    facturadoUsd: parsed.value.facturado_usd,
    recolectadoDeLoFacturadoEur: parsed.value.recolectado_de_lo_facturado_eur,
    recolectadoDeLoFacturadoUsd: parsed.value.recolectado_de_lo_facturado_usd,
    recolectadoMesesPosterioresEur: parsed.value.recolectado_meses_posteriores_eur,
    recibidoDeAnterioresEur: parsed.value.recibido_de_anteriores_eur,
    recibidoDeAnterioresUsd: parsed.value.recibido_de_anteriores_usd,
    roasFacturado: roasFacturado.value,
    cashCollectedRoas: cashRoas.value,
    activeSalesCount: parsed.value.active_sales_count,
    clicks: parsed.value.clicks,
    impressions: parsed.value.impressions,
    nexusOpportunitiesCount: parsed.value.nexus_opportunities_count,
  });
}

export function mapFunnelCohortWeekly(input: unknown): Result<FunnelCohortWeekly, MappingError> {
  const row = requireRow(input, "v_funnel_cohort_weekly");
  if (!row.ok) return row;
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  if (!monthKey.ok) return monthKey;
  if (!weekCode.ok) return weekCode;
  if (!funnel.ok) return funnel;
  const parsed = parseNumberFields(row.value, [
    "sort_order",
    "dinero_invertido_eur",
    "facturado_eur",
    "facturado_usd",
    "recolectado_de_lo_facturado_eur",
    "recolectado_de_lo_facturado_usd",
    "recibido_de_anteriores_eur",
    "recibido_de_anteriores_usd",
    "active_sales_count",
    "clicks",
    "impressions",
    "nexus_opportunities_count",
  ]);
  if (!parsed.ok) return parsed;
  const roasFacturado = asNumberOrNull(row.value.roas_facturado, "roas_facturado");
  const cashRoas = asNumberOrNull(row.value.cash_collected_roas, "cash_collected_roas");
  if (!roasFacturado.ok) return roasFacturado;
  if (!cashRoas.ok) return cashRoas;
  return ok({
    monthKey: monthKey.value,
    weekCode: weekCode.value,
    sortOrder: parsed.value.sort_order,
    funnel: funnel.value,
    dineroInvertidoEur: parsed.value.dinero_invertido_eur,
    facturadoEur: parsed.value.facturado_eur,
    facturadoUsd: parsed.value.facturado_usd,
    recolectadoDeLoFacturadoEur: parsed.value.recolectado_de_lo_facturado_eur,
    recolectadoDeLoFacturadoUsd: parsed.value.recolectado_de_lo_facturado_usd,
    recibidoDeAnterioresEur: parsed.value.recibido_de_anteriores_eur,
    recibidoDeAnterioresUsd: parsed.value.recibido_de_anteriores_usd,
    roasFacturado: roasFacturado.value,
    cashCollectedRoas: cashRoas.value,
    activeSalesCount: parsed.value.active_sales_count,
    clicks: parsed.value.clicks,
    impressions: parsed.value.impressions,
    nexusOpportunitiesCount: parsed.value.nexus_opportunities_count,
  });
}

function asDateString(value: unknown, field: string): Result<string, MappingError> {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return ok(value.slice(0, 10));
  }
  return err({ code: "mapping", message: `Campo de fecha inválido: ${field}` });
}

export function firstRpcRow(data: unknown): unknown {
  if (Array.isArray(data)) {
    return data[0] ?? null;
  }
  return data;
}

export function mapCerradoCohortRange(input: unknown): Result<CerradoCohortRange, MappingError> {
  const row = requireRow(input, "get_cerrado_cohort_range");
  if (!row.ok) return row;
  const rangeStart = asDateString(row.value.range_start, "range_start");
  const rangeEnd = asDateString(row.value.range_end, "range_end");
  if (!rangeStart.ok) return rangeStart;
  if (!rangeEnd.ok) return rangeEnd;
  const parsed = parseNumberFields(row.value, [
    "sales_rows",
    "cierres_count",
    "dinero_invertido_eur",
    "facturado_eur",
    "facturado_usd",
    "recolectado_de_lo_facturado_eur",
    "recolectado_de_lo_facturado_usd",
    "recolectado_posterior_al_rango_eur",
    "recolectado_posterior_al_rango_usd",
    "recibido_de_anteriores_eur",
    "recibido_de_anteriores_usd",
    "pendiente_de_lo_facturado_eur",
    "llamadas_count",
  ]);
  if (!parsed.ok) return parsed;
  const roasFacturado = asNumberOrNull(row.value.roas_facturado, "roas_facturado");
  const cashRoas = asNumberOrNull(row.value.cash_collected_roas, "cash_collected_roas");
  const coste = asNumberOrNull(row.value.coste_por_llamada_eur, "coste_por_llamada_eur");
  const costePct = asNumberOrNull(row.value.coste_por_llamada_relativo_pct, "coste_por_llamada_relativo_pct");
  const cac = asNumberOrNull(row.value.cac_eur, "cac_eur");
  const cacPct = asNumberOrNull(row.value.cac_relativo_pct, "cac_relativo_pct");
  for (const result of [roasFacturado, cashRoas, coste, costePct, cac, cacPct]) {
    if (!result.ok) return result;
  }
  return ok({
    rangeStart: rangeStart.value,
    rangeEnd: rangeEnd.value,
    salesRows: parsed.value.sales_rows,
    cierresCount: parsed.value.cierres_count,
    dineroInvertidoEur: parsed.value.dinero_invertido_eur,
    facturadoEur: parsed.value.facturado_eur,
    facturadoUsd: parsed.value.facturado_usd,
    recolectadoDeLoFacturadoEur: parsed.value.recolectado_de_lo_facturado_eur,
    recolectadoDeLoFacturadoUsd: parsed.value.recolectado_de_lo_facturado_usd,
    recolectadoPosteriorAlRangoEur: parsed.value.recolectado_posterior_al_rango_eur,
    recolectadoPosteriorAlRangoUsd: parsed.value.recolectado_posterior_al_rango_usd,
    recibidoDeAnterioresEur: parsed.value.recibido_de_anteriores_eur,
    recibidoDeAnterioresUsd: parsed.value.recibido_de_anteriores_usd,
    pendienteDeLoFacturadoEur: parsed.value.pendiente_de_lo_facturado_eur,
    roasFacturado: (roasFacturado as { value: number | null }).value,
    cashCollectedRoas: (cashRoas as { value: number | null }).value,
    llamadasCount: parsed.value.llamadas_count,
    costePorLlamadaEur: (coste as { value: number | null }).value,
    costePorLlamadaRelativoPct: (costePct as { value: number | null }).value,
    cacEur: (cac as { value: number | null }).value,
    cacRelativoPct: (cacPct as { value: number | null }).value,
  });
}

export function mapFunnelCohortRange(input: unknown): Result<FunnelCohortRange, MappingError> {
  const row = requireRow(input, "get_funnel_cohort_range");
  if (!row.ok) return row;
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  if (!funnel.ok) return funnel;
  const parsed = parseNumberFields(row.value, [
    "dinero_invertido_eur",
    "facturado_eur",
    "facturado_usd",
    "recolectado_de_lo_facturado_eur",
    "recolectado_de_lo_facturado_usd",
    "recolectado_posterior_al_rango_eur",
    "recibido_de_anteriores_eur",
    "recibido_de_anteriores_usd",
    "active_sales_count",
    "cierres_count",
    "llamadas_count",
    "clicks",
    "impressions",
  ]);
  if (!parsed.ok) return parsed;
  const roasFacturado = asNumberOrNull(row.value.roas_facturado, "roas_facturado");
  const cashRoas = asNumberOrNull(row.value.cash_collected_roas, "cash_collected_roas");
  const coste = asNumberOrNull(row.value.coste_por_llamada_eur, "coste_por_llamada_eur");
  const costePct = asNumberOrNull(row.value.coste_por_llamada_relativo_pct, "coste_por_llamada_relativo_pct");
  const cac = asNumberOrNull(row.value.cac_eur, "cac_eur");
  const cacPct = asNumberOrNull(row.value.cac_relativo_pct, "cac_relativo_pct");
  for (const result of [roasFacturado, cashRoas, coste, costePct, cac, cacPct]) {
    if (!result.ok) return result;
  }
  return ok({
    funnel: funnel.value,
    dineroInvertidoEur: parsed.value.dinero_invertido_eur,
    facturadoEur: parsed.value.facturado_eur,
    facturadoUsd: parsed.value.facturado_usd,
    recolectadoDeLoFacturadoEur: parsed.value.recolectado_de_lo_facturado_eur,
    recolectadoDeLoFacturadoUsd: parsed.value.recolectado_de_lo_facturado_usd,
    recolectadoPosteriorAlRangoEur: parsed.value.recolectado_posterior_al_rango_eur,
    recibidoDeAnterioresEur: parsed.value.recibido_de_anteriores_eur,
    recibidoDeAnterioresUsd: parsed.value.recibido_de_anteriores_usd,
    roasFacturado: (roasFacturado as { value: number | null }).value,
    cashCollectedRoas: (cashRoas as { value: number | null }).value,
    activeSalesCount: parsed.value.active_sales_count,
    cierresCount: parsed.value.cierres_count,
    llamadasCount: parsed.value.llamadas_count,
    costePorLlamadaEur: (coste as { value: number | null }).value,
    costePorLlamadaRelativoPct: (costePct as { value: number | null }).value,
    cacEur: (cac as { value: number | null }).value,
    cacRelativoPct: (cacPct as { value: number | null }).value,
    clicks: parsed.value.clicks,
    impressions: parsed.value.impressions,
  });
}

export function mapFunnelCallsWeekly(input: unknown): Result<FunnelCallsWeeklyRow, MappingError> {
  const row = requireRow(input, "get_funnel_calls_weekly");
  if (!row.ok) return row;
  const weekStart = asDateString(row.value.week_start, "week_start");
  const weekEnd = asDateString(row.value.week_end, "week_end");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  if (!weekStart.ok) return weekStart;
  if (!weekEnd.ok) return weekEnd;
  if (!funnel.ok) return funnel;
  const parsed = parseNumberFields(row.value, ["llamadas_count", "dinero_invertido_eur", "cierres_count"]);
  if (!parsed.ok) return parsed;
  const coste = asNumberOrNull(row.value.coste_por_llamada_eur, "coste_por_llamada_eur");
  const costePct = asNumberOrNull(row.value.coste_por_llamada_relativo_pct, "coste_por_llamada_relativo_pct");
  const cac = asNumberOrNull(row.value.cac_eur, "cac_eur");
  const cacPct = asNumberOrNull(row.value.cac_relativo_pct, "cac_relativo_pct");
  for (const result of [coste, costePct, cac, cacPct]) {
    if (!result.ok) return result;
  }
  return ok({
    weekStart: weekStart.value,
    weekEnd: weekEnd.value,
    funnel: funnel.value,
    llamadasCount: parsed.value.llamadas_count,
    dineroInvertidoEur: parsed.value.dinero_invertido_eur,
    costePorLlamadaEur: (coste as { value: number | null }).value,
    costePorLlamadaRelativoPct: (costePct as { value: number | null }).value,
    cierresCount: parsed.value.cierres_count,
    cacEur: (cac as { value: number | null }).value,
    cacRelativoPct: (cacPct as { value: number | null }).value,
  });
}

export function mapAdSpendDaily(input: unknown): Result<AdSpendDaily, MappingError> {
  const row = requireRow(input, "ad_spend_daily");
  if (!row.ok) return row;
  const spendDate = asDateString(row.value.spend_date, "spend_date");
  const monthKey = asString(row.value.month_key, "month_key");
  const weekCode = asEnum(row.value.week_code, WEEK_CODES, "week_code");
  const funnel = asEnum(row.value.funnel, FUNNELS, "funnel");
  const spend = asNumber(row.value.spend_eur, "spend_eur");
  const clicks = asNumber(row.value.clicks, "clicks");
  const impressions = asNumber(row.value.impressions, "impressions");
  for (const result of [spendDate, monthKey, weekCode, funnel, spend, clicks, impressions]) {
    if (!result.ok) return result;
  }
  return ok({
    spendDate: (spendDate as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    weekCode: (weekCode as { value: WeekCode }).value,
    funnel: (funnel as { value: FunnelType }).value,
    spendEur: (spend as { value: number }).value,
    clicks: (clicks as { value: number }).value,
    impressions: (impressions as { value: number }).value,
  });
}

export function mapCloserPerformance(input: unknown): Result<CloserPerformanceRow, MappingError> {
  const row = requireRow(input, "get_closers_performance_range");
  if (!row.ok) return row;
  const closerCode = asEnum(row.value.closer_code, MAIN_CLOSER_CODES, "closer_code");
  const closerName = asString(row.value.closer_name, "closer_name");
  const funnel = asEnum(row.value.funnel, CLOSER_FUNNELS, "funnel");
  const llamadas = asNumber(row.value.llamadas_count, "llamadas_count");
  const cierres = asNumber(row.value.cierres_count, "cierres_count");
  const closeRate = asNumberOrNull(row.value.close_rate_pct, "close_rate_pct");
  const facturado = asNumber(row.value.facturado_eur, "facturado_eur");
  const recolectado = asNumber(row.value.recolectado_de_lo_facturado_eur, "recolectado_de_lo_facturado_eur");
  for (const result of [closerCode, closerName, funnel, llamadas, cierres, closeRate, facturado, recolectado]) {
    if (!result.ok) return result;
  }
  const code = (closerCode as { value: MainCloserCode }).value;
  const llamadasCount = (llamadas as { value: number }).value;
  const cierresCount = (cierres as { value: number }).value;
  return ok({
    closerCode: code,
    closerName: closerDisplayName(code, (closerName as { value: string }).value),
    funnel: (funnel as { value: CloserFunnel }).value,
    llamadasCount,
    cierresCount,
    closeRatePct: computeCloseRatePct(llamadasCount, cierresCount),
    facturadoEur: (facturado as { value: number }).value,
    recolectadoDeLoFacturadoEur: (recolectado as { value: number }).value,
  });
}

export function mapMany<T>(
  rows: unknown,
  mapper: (row: unknown) => Result<T, MappingError>,
  label: string,
): Result<T[], MappingError> {
  if (!Array.isArray(rows)) {
    return err({ code: "mapping", message: `Se esperaba una lista en ${label}` });
  }
  const mapped: T[] = [];
  for (const row of rows) {
    const result = mapper(row);
    if (!result.ok) {
      return result;
    }
    mapped.push(result.value);
  }
  return ok(mapped);
}
