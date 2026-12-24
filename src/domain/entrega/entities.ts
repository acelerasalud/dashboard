export const DELIVERY_STATUSES = ["sin_lanzar", "vendiendo", "estancado", "inactivo"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const MARKET_STATUSES = ["vendiendo", "estancado", "inactivo"] as const;
export type MarketStatus = (typeof MARKET_STATUSES)[number];

export const CLIENT_STATUS_FILTERS = ["todos", "vendiendo", "estancado", "inactivo", "sin_lanzar"] as const;
export type ClientStatusFilter = (typeof CLIENT_STATUS_FILTERS)[number];

export const SEMAPHORE_COLORS = ["blue", "green", "yellow", "red"] as const;
export type SemaphoreColor = (typeof SEMAPHORE_COLORS)[number];

export const METRIC_DIRECTIONS = ["higher_is_better", "lower_is_better"] as const;
export type MetricDirection = (typeof METRIC_DIRECTIONS)[number];

export const PROTOCOL5_METRIC_KEYS = [
  "coste_seguidor",
  "pct_visita_seguidor",
  "tasa_oferta",
  "tasa_aceptacion",
  "tasa_cierre",
  "cpll_relativo",
  "cac_relativo",
] as const;
export type Protocol5MetricKey = (typeof PROTOCOL5_METRIC_KEYS)[number];

export const ALERT_SEVERITIES = ["critica", "alta", "media"] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_STATUSES = ["abierta", "en_curso", "resuelta"] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

export const ALERT_SEVERITY_FILTERS = ["todas", "critica", "alta", "media"] as const;
export type AlertSeverityFilter = (typeof ALERT_SEVERITY_FILTERS)[number];

export const ALERT_STATUS_FILTERS = ["abierta", "en_curso", "resuelta"] as const;
export type AlertStatusFilter = (typeof ALERT_STATUS_FILTERS)[number];

export const AUDIT_REQUEST_STATUSES = ["pendiente", "enviada", "completada"] as const;
export type AuditRequestStatus = (typeof AUDIT_REQUEST_STATUSES)[number];

export const ENTREGA_SUBTABS = ["global", "mentor", "alertas"] as const;
export type EntregaSubtab = (typeof ENTREGA_SUBTABS)[number];

export const WEEK_RANGE_PRESETS = ["last4", "last8", "all", "custom"] as const;
export type WeekRangePreset = (typeof WEEK_RANGE_PRESETS)[number];

export const METRICS_GRANULARITIES = ["month", "week"] as const;
export type MetricsGranularity = (typeof METRICS_GRANULARITIES)[number];

export const DEFAULT_REFERENCE_TICKET_EUR = 500;

export const CLIENT_SHEET_METRIC_KEYS = [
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
] as const;
export type ClientSheetMetricKey = (typeof CLIENT_SHEET_METRIC_KEYS)[number];

export const CLIENT_SHEET_COLUMNS: readonly {
  readonly key: ClientSheetMetricKey;
  readonly label: string;
  readonly unit: "eur" | "count" | "pct";
  readonly semaphore: boolean;
}[] = [
  { key: "inversion_eur", label: "Inversión", unit: "eur", semaphore: false },
  { key: "nuevos_seguidores", label: "Seguidores", unit: "count", semaphore: false },
  { key: "coste_seguidor", label: "Coste / seg.", unit: "eur", semaphore: true },
  { key: "pct_visita_seguidor", label: "% Visita → Seg.", unit: "pct", semaphore: true },
  { key: "ofertas_llamada", label: "Ofertas lanzadas", unit: "count", semaphore: false },
  { key: "tasa_oferta", label: "Tasa oferta", unit: "pct", semaphore: true },
  { key: "ofertas_aceptadas", label: "Ofertas aceptadas", unit: "count", semaphore: false },
  { key: "tasa_aceptacion", label: "Tasa aceptación", unit: "pct", semaphore: true },
  { key: "llamadas", label: "Llamadas", unit: "count", semaphore: false },
  { key: "cpll_relativo", label: "CPLL relativo", unit: "pct", semaphore: true },
  { key: "ventas", label: "Ventas", unit: "count", semaphore: false },
  { key: "tasa_cierre", label: "Tasa cierre", unit: "pct", semaphore: true },
  { key: "cac_relativo", label: "CAC relativo", unit: "pct", semaphore: true },
];

export type DeliveryMentorSummary = {
  readonly mentorCode: string;
  readonly mentorName: string;
  readonly slackUserId: string | null;
  readonly isActive: boolean;
  readonly sortOrder: number;
  readonly totalActiveClients: number;
  readonly sinLanzarCount: number;
  readonly enMercadoCount: number;
  readonly vendiendoCount: number;
  readonly vendiendoPctMercado: number;
  readonly estancadoCount: number;
  readonly estancadoPctMercado: number;
  readonly inactivoCount: number;
  readonly inactivoPctMercado: number;
  readonly totalSalesReported: number;
  readonly openAlertsCount: number;
  readonly criticalAlertsCount: number;
};

export type DeliveryGlobalSummary = {
  readonly totalActiveClients: number;
  readonly sinLanzarCount: number;
  readonly sinLanzarPctTotal: number;
  readonly enMercadoCount: number;
  readonly enMercadoPctTotal: number;
  readonly vendiendoCount: number;
  readonly vendiendoPctMercado: number;
  readonly estancadoCount: number;
  readonly estancadoPctMercado: number;
  readonly inactivoCount: number;
  readonly inactivoPctMercado: number;
  readonly escalaCount: number;
  readonly clientsWithSheetCount: number;
  readonly totalSalesReported: number;
  readonly openAlertsCount: number;
  readonly criticalAlertsCount: number;
  readonly highAlertsCount: number;
  readonly mediumAlertsCount: number;
  readonly lastSyncedAt: string | null;
};

export type DeliveryClient = {
  readonly id: string;
  readonly clientName: string;
  readonly mentorCode: string;
  readonly mentorName: string;
  readonly program: string;
  readonly slackChannelId: string | null;
  readonly slackChannelName: string | null;
  readonly slackChannelUrl: string | null;
  readonly driveSheetId: string | null;
  readonly driveSheetUrl: string | null;
  readonly hasLaunched: boolean;
  readonly deliveryStatus: DeliveryStatus;
  readonly lastActivityAt: string | null;
  readonly salesReportedCount: number;
  readonly salesSources: readonly string[];
  readonly statusSummary: string | null;
  readonly weeksWithMetricsCount: number;
  readonly latestWeekStart: string | null;
  readonly openAlertsCount: number;
  readonly criticalAlertsCount: number;
  readonly lastDecisionDate: string | null;
  readonly lastDecisionTitle: string | null;
  readonly lastDecisionSummary: string | null;
};

export type DeliveryAlert = {
  readonly id: string;
  readonly clientId: string;
  readonly clientName: string;
  readonly program: string;
  readonly deliveryStatus: DeliveryStatus;
  readonly mentorCode: string;
  readonly mentorName: string;
  readonly severity: AlertSeverity;
  readonly title: string;
  readonly description: string;
  readonly slackPermalink: string | null;
  readonly detectedAt: string;
  readonly status: AlertStatus;
};

export type MetricBenchmark = {
  readonly metricKey: string;
  readonly metricLabel: string;
  readonly unit: string;
  readonly direction: MetricDirection;
  readonly redLimit: number | null;
  readonly yellowLimit: number | null;
  readonly greenLimit: number | null;
  readonly blueLimit: number | null;
  readonly sortOrder: number;
  readonly notes: string | null;
};

export type WeeklyMetricValues = Readonly<Record<string, number | null>>;
export type WeeklyMetricStatuses = Readonly<Record<string, SemaphoreColor | null>>;

export type ClientWeeklyMetrics = {
  readonly id: string;
  readonly clientId: string;
  readonly weekStart: string;
  readonly weekLabel: string;
  readonly metrics: WeeklyMetricValues;
  readonly statuses: WeeklyMetricStatuses;
  readonly notes: string | null;
  readonly ticketEur: number | null;
  readonly ticketIsDefault: boolean;
};

export type ClientMonthlyMetrics = {
  readonly clientId: string;
  readonly monthKey: string;
  readonly monthStart: string;
  readonly weeksCount: number;
  readonly ticketEur: number | null;
  readonly ticketIsDefault: boolean;
  readonly metrics: WeeklyMetricValues;
  readonly statuses: WeeklyMetricStatuses;
};

export type ClientDecision = {
  readonly id: string;
  readonly clientId: string;
  readonly mentorCode: string;
  readonly decisionDate: string;
  readonly title: string;
  readonly summary: string;
  readonly slackPermalink: string | null;
};

export type AuditRequest = {
  readonly id: string;
  readonly clientId: string;
  readonly requestedBy: string;
  readonly requestedAt: string;
  readonly targetBot: string;
  readonly promptPayload: string;
  readonly status: AuditRequestStatus;
};

export type DeliveryClientDetail = {
  readonly client: DeliveryClient;
  readonly weeks: readonly ClientWeeklyMetrics[];
  readonly months: readonly ClientMonthlyMetrics[];
  readonly decisions: readonly ClientDecision[];
  readonly alerts: readonly DeliveryAlert[];
  readonly auditRequests: readonly AuditRequest[];
  readonly benchmarks: readonly MetricBenchmark[];
  readonly dossier: import("./dossier").ClientDossier | null;
  readonly dossierState: import("./dossier").DossierLoadState;
  readonly dossierError: string | null;
};

export type WeekDateRange = {
  readonly start: string | null;
  readonly end: string | null;
};
