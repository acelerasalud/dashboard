export const WEEK_CODES = ["S1", "S2", "S3", "S4", "S5", "SF"] as const;
export type WeekCode = (typeof WEEK_CODES)[number];

export const WEEK_FILTERS = ["all", "S1", "S2", "S3", "S4", "SF"] as const;
export type WeekFilter = (typeof WEEK_FILTERS)[number];

export const FUNNELS = ["vsl", "social", "webinar", "backend", "other"] as const;
export type FunnelType = (typeof FUNNELS)[number];

export const BADGE_TONES = ["success", "warning", "danger", "neutral", "info"] as const;
export type BadgeTone = (typeof BADGE_TONES)[number];

export const RECONCILIATION_STATUSES = [
  "encaja",
  "parcial",
  "solo_reserva",
  "sin_cobro",
  "baja",
  "mes_anterior_p7",
  "comprometido",
  "diferido",
] as const;
export type ReconciliationStatus = (typeof RECONCILIATION_STATUSES)[number];

export const SUBTABS = [
  "cerrado",
  "vsl",
  "social",
  "webinar",
  "backend",
  "cash_atrasado",
  "balance_100k",
] as const;
export type SubtabCode = (typeof SUBTABS)[number];

export const CAJA_SUBTAB_CODES = [...SUBTABS, "closers"] as const;
export type CajaSubtabCode = (typeof CAJA_SUBTAB_CODES)[number];

export const DASHBOARD_ROLES = ["ceo", "direccion"] as const;
export type DashboardRole = (typeof DASHBOARD_ROLES)[number];

export type ReportingMonth = {
  readonly monthKey: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly allLabel: string;
  readonly cutoffLabel: string | null;
  readonly goalUsd: number;
  readonly weeklyGoalUsd: number;
  readonly fxEurUsd: number;
  readonly daysRemaining: number;
  readonly excelFileId: string;
  readonly excelTabName: string | null;
  readonly verificationSummary: string | null;
  readonly limitationSummary: string | null;
};

export type ReportingWeek = {
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly label: string;
  readonly groupLabel: string;
  readonly isForecast: boolean;
  readonly goalUsd: number;
  readonly sortOrder: number;
};

export type CerradoKpiRow = {
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly totalRows: number;
  readonly rowsEncaja: number;
  readonly rowsAlert: number;
  readonly excelReceivedEur: number;
  readonly excelBilledEur: number;
  readonly realReceivedCurrentMonthEur: number;
  readonly realReceivedCurrentMonthUsd: number;
  readonly excelPrevMonthColadosEur: number;
  readonly sinCobroConfirmadoEur: number;
  readonly billedEur: number;
  readonly billedUsd: number;
};

export type CerradoRow = {
  readonly id: string;
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly inExcel: boolean;
  readonly excelRawName: string | null;
  readonly clientName: string;
  readonly funnel: FunnelType;
  readonly funnelLabel: string | null;
  readonly closerLabel: string | null;
  readonly saleDate: string | null;
  readonly saleDateLabel: string | null;
  readonly excelReceivedEur: number | null;
  readonly excelBilledEur: number | null;
  readonly excelBilledLabel: string | null;
  readonly realReceivedEur: number;
  readonly billedEur: number;
  readonly billedUsd: number | null;
  readonly reconciliationStatus: ReconciliationStatus;
  readonly statusBadgeTone: BadgeTone;
  readonly statusLabel: string;
  readonly movedToDelayedCash: boolean;
  readonly verificationNote: string | null;
  readonly linkedPaymentsCount: number;
  readonly cohortCollectedEur: number;
  readonly cohortCollectedUsd: number;
  readonly collectedSameMonthEur: number;
  readonly collectedLaterMonthsEur: number;
  readonly collectedLaterMonthsUsd: number;
  readonly cohortPendingEur: number;
  readonly lastPaymentDate: string | null;
};

export type CerradoCohortMonthly = {
  readonly monthKey: string;
  readonly salesRows: number;
  readonly facturadoEur: number;
  readonly facturadoUsd: number;
  readonly recolectadoDeLoFacturadoEur: number;
  readonly recolectadoDeLoFacturadoUsd: number;
  readonly recolectadoEnMismoMesEur: number;
  readonly recolectadoMesesPosterioresEur: number;
  readonly recolectadoMesesPosterioresUsd: number;
  readonly recibidoDeAnterioresEur: number;
  readonly recibidoDeAnterioresUsd: number;
  readonly pendienteDeLoFacturadoEur: number;
};

export type CerradoCohortWeekly = {
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly sortOrder: number;
  readonly salesRows: number;
  readonly facturadoEur: number;
  readonly facturadoUsd: number;
  readonly recolectadoDeLoFacturadoEur: number;
  readonly recolectadoDeLoFacturadoUsd: number;
  readonly recibidoDeAnterioresEur: number;
  readonly recibidoDeAnterioresUsd: number;
  readonly pendienteDeLoFacturadoEur: number;
};

export type FunnelCohortMonthly = {
  readonly monthKey: string;
  readonly funnel: FunnelType;
  readonly dineroInvertidoEur: number;
  readonly facturadoEur: number;
  readonly facturadoUsd: number;
  readonly recolectadoDeLoFacturadoEur: number;
  readonly recolectadoDeLoFacturadoUsd: number;
  readonly recolectadoMesesPosterioresEur: number;
  readonly recibidoDeAnterioresEur: number;
  readonly recibidoDeAnterioresUsd: number;
  readonly roasFacturado: number | null;
  readonly cashCollectedRoas: number | null;
  readonly activeSalesCount: number;
  readonly clicks: number;
  readonly impressions: number;
  readonly nexusOpportunitiesCount: number;
};

export type FunnelCohortWeekly = {
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly sortOrder: number;
  readonly funnel: FunnelType;
  readonly dineroInvertidoEur: number;
  readonly facturadoEur: number;
  readonly facturadoUsd: number;
  readonly recolectadoDeLoFacturadoEur: number;
  readonly recolectadoDeLoFacturadoUsd: number;
  readonly recibidoDeAnterioresEur: number;
  readonly recibidoDeAnterioresUsd: number;
  readonly roasFacturado: number | null;
  readonly cashCollectedRoas: number | null;
  readonly activeSalesCount: number;
  readonly clicks: number;
  readonly impressions: number;
  readonly nexusOpportunitiesCount: number;
};

export type CerradoCohortView = {
  readonly salesRows: number;
  readonly facturadoEur: number;
  readonly facturadoUsd: number;
  readonly recolectadoDeLoFacturadoEur: number;
  readonly recolectadoDeLoFacturadoUsd: number;
  readonly recolectadoMesesPosterioresEur: number;
  readonly recolectadoMesesPosterioresUsd: number | null;
  readonly recibidoDeAnterioresEur: number;
  readonly recibidoDeAnterioresUsd: number;
  readonly pendienteDeLoFacturadoEur: number;
  readonly dineroInvertidoEur: number;
  readonly llamadasCount: number;
  readonly costePorLlamadaEur: number | null;
  readonly costePorLlamadaRelativoPct: number | null;
  readonly cierresCount: number;
  readonly cacEur: number | null;
  readonly cacRelativoPct: number | null;
};

export type FunnelCohortView = {
  readonly dineroInvertidoEur: number;
  readonly facturadoEur: number;
  readonly facturadoUsd: number;
  readonly recolectadoDeLoFacturadoEur: number;
  readonly recolectadoDeLoFacturadoUsd: number;
  readonly recolectadoMesesPosterioresEur: number;
  readonly recibidoDeAnterioresEur: number;
  readonly recibidoDeAnterioresUsd: number;
  readonly roasFacturado: number | null;
  readonly cashCollectedRoas: number | null;
  readonly activeSalesCount: number;
  readonly llamadasCount: number;
  readonly costePorLlamadaEur: number | null;
  readonly costePorLlamadaRelativoPct: number | null;
  readonly cierresCount: number;
  readonly cacEur: number | null;
  readonly cacRelativoPct: number | null;
  readonly clicks: number;
  readonly impressions: number;
};

export type CerradoCohortRange = {
  readonly rangeStart: string;
  readonly rangeEnd: string;
  readonly salesRows: number;
  readonly cierresCount: number;
  readonly dineroInvertidoEur: number;
  readonly facturadoEur: number;
  readonly facturadoUsd: number;
  readonly recolectadoDeLoFacturadoEur: number;
  readonly recolectadoDeLoFacturadoUsd: number;
  readonly recolectadoPosteriorAlRangoEur: number;
  readonly recolectadoPosteriorAlRangoUsd: number;
  readonly recibidoDeAnterioresEur: number;
  readonly recibidoDeAnterioresUsd: number;
  readonly pendienteDeLoFacturadoEur: number;
  readonly roasFacturado: number | null;
  readonly cashCollectedRoas: number | null;
  readonly llamadasCount: number;
  readonly costePorLlamadaEur: number | null;
  readonly costePorLlamadaRelativoPct: number | null;
  readonly cacEur: number | null;
  readonly cacRelativoPct: number | null;
};

export type FunnelCohortRange = {
  readonly funnel: FunnelType;
  readonly dineroInvertidoEur: number;
  readonly facturadoEur: number;
  readonly facturadoUsd: number;
  readonly recolectadoDeLoFacturadoEur: number;
  readonly recolectadoDeLoFacturadoUsd: number;
  readonly recolectadoPosteriorAlRangoEur: number;
  readonly recibidoDeAnterioresEur: number;
  readonly recibidoDeAnterioresUsd: number;
  readonly roasFacturado: number | null;
  readonly cashCollectedRoas: number | null;
  readonly activeSalesCount: number;
  readonly cierresCount: number;
  readonly llamadasCount: number;
  readonly costePorLlamadaEur: number | null;
  readonly costePorLlamadaRelativoPct: number | null;
  readonly cacEur: number | null;
  readonly cacRelativoPct: number | null;
  readonly clicks: number;
  readonly impressions: number;
};

export type FunnelCallsWeeklyRow = {
  readonly weekStart: string;
  readonly weekEnd: string;
  readonly funnel: FunnelType;
  readonly llamadasCount: number;
  readonly dineroInvertidoEur: number;
  readonly costePorLlamadaEur: number | null;
  readonly costePorLlamadaRelativoPct: number | null;
  readonly cierresCount: number;
  readonly cacEur: number | null;
  readonly cacRelativoPct: number | null;
};

export type AdSpendDaily = {
  readonly spendDate: string;
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly funnel: FunnelType;
  readonly spendEur: number;
  readonly clicks: number;
  readonly impressions: number;
};

export type FunnelPerformanceRow = {
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly funnel: FunnelType;
  readonly adSpend: number;
  readonly adCurrency: "EUR" | "USD";
  readonly clicks: number;
  readonly impressions: number;
  readonly cpc: number | null;
  readonly ctr: number | null;
  readonly nexusOpportunitiesCount: number;
  readonly metaLeadsCount: number | null;
  readonly zerochatsActiveLeads: number | null;
  readonly totalOperations: number;
  readonly activeSalesCount: number;
  readonly cashNewEur: number;
  readonly cashNewUsd: number;
  readonly billedEur: number;
  readonly billedUsd: number;
  readonly cpo: number | null;
  readonly roas: number | null;
};

export type FunnelOperation = {
  readonly id: string;
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly funnel: FunnelType;
  readonly clientName: string;
  readonly closerLabel: string | null;
  readonly operationDate: string | null;
  readonly operationDateLabel: string | null;
  readonly operationType: string | null;
  readonly statusLabel: string;
  readonly statusBadgeTone: BadgeTone;
  readonly cashNewEur: number;
  readonly cashNewUsd: number;
  readonly billedEur: number;
  readonly billedUsd: number;
  readonly excludedFromFunnelCash: boolean;
  readonly excludedCashNoteEur: number | null;
  readonly sourceTag: string | null;
  readonly note: string | null;
};

export type MetaAdsWeek = {
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly funnel: FunnelType;
  readonly campaignSummary: string | null;
  readonly campaignCount: number;
  readonly spend: number;
  readonly clicks: number;
  readonly impressions: number;
  readonly cpc: number | null;
  readonly ctr: number | null;
  readonly nexusOpportunitiesCount: number;
  readonly zerochatsActiveLeads: number | null;
};

export type BackendRenewal = {
  readonly id: string;
  readonly monthKey: string;
  readonly clientName: string;
  readonly programName: string | null;
  readonly renewalStatus: string;
  readonly expiryDate: string | null;
  readonly expectedTicketEur: number;
  readonly closeProbability: number;
  readonly note: string | null;
};

export type CashAtrasadoRow = {
  readonly id: string;
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly paymentDate: string;
  readonly originalCloseDate: string | null;
  readonly originalCloseMonth: string | null;
  readonly clientName: string;
  readonly programName: string | null;
  readonly nexusOpportunityId: string | null;
  readonly nexusIdNote: string | null;
  readonly platform: string;
  readonly externalPaymentId: string | null;
  readonly referenceNote: string | null;
  readonly funnel: FunnelType;
  readonly closerDisplay: string;
  readonly amountEur: number;
  readonly amountUsd: number;
};

export type BalanceWeeklyRow = {
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly weekLabel: string;
  readonly groupLabel: string;
  readonly isForecast: boolean;
  readonly sortOrder: number;
  readonly weekGoalUsd: number;
  readonly cashNewFunnelsUsd: number;
  readonly cashNewBackendUsd: number;
  readonly cashDelayedUsd: number;
  readonly totalCashUsd: number;
  readonly diffVsGoalUsd: number;
  readonly pctVsWeekGoal: number;
  readonly billedUsd: number;
  readonly salesCount: number;
};

export type BalanceSummary = {
  readonly monthKey: string;
  readonly label: string;
  readonly cutoffLabel: string | null;
  readonly goalUsd: number;
  readonly weeklyGoalUsd: number;
  readonly daysRemaining: number;
  readonly cashNewUsd: number;
  readonly cashDelayedUsd: number;
  readonly totalCashUsd: number;
  readonly remainingToGoalUsd: number;
  readonly pctGoal: number;
  readonly cashDelayedEur: number;
  readonly delayedPaymentsCount: number;
  readonly delayedClientsCount: number;
  readonly totalAdSpendEur: number;
  readonly acquisitionCashNewEur: number;
  readonly globalRoas: number | null;
  readonly pendingBalancesEur: number;
  readonly pendingBalancesUsd: number;
  readonly nextWeekNewMoneyUsd: number;
  readonly seguimientoPotentialUsd: number;
  readonly renewalsPotentialUsd: number;
  readonly verificationSummary: string | null;
  readonly limitationSummary: string | null;
};

export type FunnelMixRow = {
  readonly monthKey: string;
  readonly funnel: FunnelType;
  readonly totalUsd: number;
  readonly newCashUsd: number;
  readonly delayedCashUsd: number;
  readonly pctShare: number;
};

export type PendingBalance = {
  readonly id: string;
  readonly monthKey: string;
  readonly clientName: string;
  readonly funnel: FunnelType;
  readonly pendingEur: number;
  readonly pendingUsd: number | null;
  readonly dueLabel: string | null;
  readonly status: string;
  readonly note: string | null;
};

export type BalanceProjection = {
  readonly id: string;
  readonly monthKey: string;
  readonly weekCode: WeekCode;
  readonly category: string;
  readonly label: string;
  readonly unitCount: number;
  readonly closeRate: number;
  readonly avgTicketUsd: number;
  readonly projectedUsd: number;
  readonly detailNote: string | null;
};

export type PeriodNote = {
  readonly id: string;
  readonly monthKey: string;
  readonly subtab: SubtabCode;
  readonly noteType: string;
  readonly title: string | null;
  readonly body: string;
  readonly sortOrder: number;
};

export type Closer = {
  readonly code: string;
  readonly displayName: string;
};

export type DashboardUser = {
  readonly userId: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: DashboardRole;
  readonly isActive: boolean;
};

export type CashSplit = {
  readonly cashNew: number;
  readonly cashDelayed: number;
  readonly total: number;
};

export type BalanceProgress = {
  readonly pctGoal: number;
  readonly remainingUsd: number;
  readonly newSharePct: number;
  readonly delayedSharePct: number;
};
