import {
  ALERT_SEVERITIES,
  ALERT_STATUSES,
  AUDIT_REQUEST_STATUSES,
  DELIVERY_STATUSES,
  METRIC_DIRECTIONS,
  SEMAPHORE_COLORS,
  type AlertSeverity,
  type AlertStatus,
  type AuditRequest,
  type AuditRequestStatus,
  type ClientDecision,
  type ClientMonthlyMetrics,
  type ClientWeeklyMetrics,
  type DeliveryAlert,
  type DeliveryClient,
  type DeliveryGlobalSummary,
  type DeliveryMentorSummary,
  type DeliveryStatus,
  type MetricBenchmark,
  type MetricDirection,
  type SemaphoreColor,
  type WeeklyMetricStatuses,
  type WeeklyMetricValues,
} from "../../domain/entrega/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import { asBoolean, asNumber, asNumberOrNull, asString, asStringOrNull, type MappingError } from "./mappers";

type Row = Record<string, unknown>;

function requireRow(value: unknown, label: string): Result<Row, MappingError> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return ok(value as Row);
  }
  return err({ code: "mapping", message: `Fila inválida en ${label}` });
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], field: string): Result<T, MappingError> {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) {
    return ok(value as T);
  }
  return err({ code: "mapping", message: `Valor no permitido en ${field}: ${String(value)}` });
}

function asStringArray(value: unknown, field: string): Result<readonly string[], MappingError> {
  if (value === null || value === undefined) {
    return ok([]);
  }
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return ok(value);
  }
  return err({ code: "mapping", message: `Lista de texto inválida: ${field}` });
}

function asDateOnly(value: unknown, field: string): Result<string, MappingError> {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return ok(value.slice(0, 10));
  }
  return err({ code: "mapping", message: `Campo de fecha inválido: ${field}` });
}

function asDateOnlyOrNull(value: unknown, field: string): Result<string | null, MappingError> {
  if (value === null || value === undefined || value === "") {
    return ok(null);
  }
  return asDateOnly(value, field);
}

function asIsoOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function asMetricNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function asJsonObject(value: unknown, field: string): Result<Row, MappingError> {
  if (value === null || value === undefined) {
    return ok({});
  }
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return asJsonObject(parsed, field);
    } catch {
      return err({ code: "mapping", message: `JSON inválido: ${field}` });
    }
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return ok(value as Row);
  }
  return err({ code: "mapping", message: `Objeto JSON inválido: ${field}` });
}

function asBooleanLoose(value: unknown): boolean | null {
  if (typeof value === "boolean") {
    return value;
  }
  if (value === "true") {
    return true;
  }
  if (value === "false") {
    return false;
  }
  return null;
}

function mapMetricValues(value: unknown, field: string): Result<WeeklyMetricValues, MappingError> {
  const object = asJsonObject(value, field);
  if (!object.ok) return object;
  const mapped: Record<string, number | null> = {};
  for (const [key, item] of Object.entries(object.value)) {
    if (key === "ticket_is_default") {
      continue;
    }
    mapped[key] = asMetricNumber(item);
  }
  return ok(mapped);
}

function extractTicket(metrics: Row): { ticketEur: number | null; ticketIsDefault: boolean } {
  const ticketEur = asMetricNumber(metrics.ticket_eur);
  const flagged = asBooleanLoose(metrics.ticket_is_default);
  return {
    ticketEur,
    ticketIsDefault: flagged ?? ticketEur === null,
  };
}

function mapMetricStatuses(value: unknown, field: string): Result<WeeklyMetricStatuses, MappingError> {
  const object = asJsonObject(value, field);
  if (!object.ok) return object;
  const mapped: Record<string, SemaphoreColor | null> = {};
  for (const [key, item] of Object.entries(object.value)) {
    if (item === null || item === undefined || item === "") {
      mapped[key] = null;
      continue;
    }
    if (typeof item === "string" && (SEMAPHORE_COLORS as readonly string[]).includes(item)) {
      mapped[key] = item as SemaphoreColor;
      continue;
    }
    return err({ code: "mapping", message: `Semáforo inválido en ${field}.${key}` });
  }
  return ok(mapped);
}

export function mapDeliveryGlobalSummary(input: unknown): Result<DeliveryGlobalSummary, MappingError> {
  const row = requireRow(input, "v_delivery_global_summary");
  if (!row.ok) return row;
  const numbers = [
    "total_active_clients",
    "sin_lanzar_count",
    "sin_lanzar_pct_total",
    "en_mercado_count",
    "en_mercado_pct_total",
    "vendiendo_count",
    "vendiendo_pct_mercado",
    "estancado_count",
    "estancado_pct_mercado",
    "inactivo_count",
    "inactivo_pct_mercado",
    "escala_count",
    "clients_with_sheet_count",
    "total_sales_reported",
    "open_alerts_count",
    "critical_alerts_count",
    "high_alerts_count",
    "medium_alerts_count",
  ] as const;
  const mapped: Record<(typeof numbers)[number], number> = {} as Record<(typeof numbers)[number], number>;
  for (const field of numbers) {
    const value = asNumber(row.value[field], field);
    if (!value.ok) return value;
    mapped[field] = value.value;
  }
  return ok({
    totalActiveClients: mapped.total_active_clients,
    sinLanzarCount: mapped.sin_lanzar_count,
    sinLanzarPctTotal: mapped.sin_lanzar_pct_total,
    enMercadoCount: mapped.en_mercado_count,
    enMercadoPctTotal: mapped.en_mercado_pct_total,
    vendiendoCount: mapped.vendiendo_count,
    vendiendoPctMercado: mapped.vendiendo_pct_mercado,
    estancadoCount: mapped.estancado_count,
    estancadoPctMercado: mapped.estancado_pct_mercado,
    inactivoCount: mapped.inactivo_count,
    inactivoPctMercado: mapped.inactivo_pct_mercado,
    escalaCount: mapped.escala_count,
    clientsWithSheetCount: mapped.clients_with_sheet_count,
    totalSalesReported: mapped.total_sales_reported,
    openAlertsCount: mapped.open_alerts_count,
    criticalAlertsCount: mapped.critical_alerts_count,
    highAlertsCount: mapped.high_alerts_count,
    mediumAlertsCount: mapped.medium_alerts_count,
    lastSyncedAt: asIsoOrNull(row.value.last_synced_at),
  });
}

export function mapDeliveryMentorSummary(input: unknown): Result<DeliveryMentorSummary, MappingError> {
  const row = requireRow(input, "v_delivery_mentor_summary");
  if (!row.ok) return row;
  const mentorCode = asString(row.value.mentor_code, "mentor_code");
  const mentorName = asString(row.value.mentor_name, "mentor_name");
  const isActive = asBoolean(row.value.is_active, "is_active");
  const sortOrder = asNumber(row.value.sort_order, "sort_order");
  const totalActiveClients = asNumber(row.value.total_active_clients, "total_active_clients");
  const sinLanzarCount = asNumber(row.value.sin_lanzar_count, "sin_lanzar_count");
  const enMercadoCount = asNumber(row.value.en_mercado_count, "en_mercado_count");
  const vendiendoCount = asNumber(row.value.vendiendo_count, "vendiendo_count");
  const vendiendoPct = asNumber(row.value.vendiendo_pct_mercado, "vendiendo_pct_mercado");
  const estancadoCount = asNumber(row.value.estancado_count, "estancado_count");
  const estancadoPct = asNumber(row.value.estancado_pct_mercado, "estancado_pct_mercado");
  const inactivoCount = asNumber(row.value.inactivo_count, "inactivo_count");
  const inactivoPct = asNumber(row.value.inactivo_pct_mercado, "inactivo_pct_mercado");
  const totalSales = asNumber(row.value.total_sales_reported, "total_sales_reported");
  const openAlerts = asNumber(row.value.open_alerts_count, "open_alerts_count");
  const criticalAlerts = asNumber(row.value.critical_alerts_count, "critical_alerts_count");
  for (const result of [
    mentorCode,
    mentorName,
    isActive,
    sortOrder,
    totalActiveClients,
    sinLanzarCount,
    enMercadoCount,
    vendiendoCount,
    vendiendoPct,
    estancadoCount,
    estancadoPct,
    inactivoCount,
    inactivoPct,
    totalSales,
    openAlerts,
    criticalAlerts,
  ]) {
    if (!result.ok) return result;
  }
  return ok({
    mentorCode: (mentorCode as { value: string }).value,
    mentorName: (mentorName as { value: string }).value,
    slackUserId: asStringOrNull(row.value.slack_user_id),
    isActive: (isActive as { value: boolean }).value,
    sortOrder: (sortOrder as { value: number }).value,
    totalActiveClients: (totalActiveClients as { value: number }).value,
    sinLanzarCount: (sinLanzarCount as { value: number }).value,
    enMercadoCount: (enMercadoCount as { value: number }).value,
    vendiendoCount: (vendiendoCount as { value: number }).value,
    vendiendoPctMercado: (vendiendoPct as { value: number }).value,
    estancadoCount: (estancadoCount as { value: number }).value,
    estancadoPctMercado: (estancadoPct as { value: number }).value,
    inactivoCount: (inactivoCount as { value: number }).value,
    inactivoPctMercado: (inactivoPct as { value: number }).value,
    totalSalesReported: (totalSales as { value: number }).value,
    openAlertsCount: (openAlerts as { value: number }).value,
    criticalAlertsCount: (criticalAlerts as { value: number }).value,
  });
}

export function mapDeliveryClient(input: unknown): Result<DeliveryClient, MappingError> {
  const row = requireRow(input, "v_delivery_clients");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const clientName = asString(row.value.client_name, "client_name");
  const mentorCode = asString(row.value.mentor_code, "mentor_code");
  const mentorName = asString(row.value.mentor_name, "mentor_name");
  const program = asString(row.value.program ?? "", "program");
  const hasLaunched = asBoolean(row.value.has_launched, "has_launched");
  const deliveryStatus = asEnum(row.value.delivery_status, DELIVERY_STATUSES, "delivery_status");
  const salesReportedCount = asNumber(row.value.sales_reported_count, "sales_reported_count");
  const salesSources = asStringArray(row.value.sales_sources, "sales_sources");
  const weeksWithMetricsCount = asNumber(row.value.weeks_with_metrics_count, "weeks_with_metrics_count");
  const latestWeekStart = asDateOnlyOrNull(row.value.latest_week_start, "latest_week_start");
  const openAlertsCount = asNumber(row.value.open_alerts_count, "open_alerts_count");
  const criticalAlertsCount = asNumber(row.value.critical_alerts_count, "critical_alerts_count");
  const lastDecisionDate = asDateOnlyOrNull(row.value.last_decision_date, "last_decision_date");
  for (const result of [
    id,
    clientName,
    mentorCode,
    mentorName,
    program,
    hasLaunched,
    deliveryStatus,
    salesReportedCount,
    salesSources,
    weeksWithMetricsCount,
    latestWeekStart,
    openAlertsCount,
    criticalAlertsCount,
    lastDecisionDate,
  ]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    clientName: (clientName as { value: string }).value,
    mentorCode: (mentorCode as { value: string }).value,
    mentorName: (mentorName as { value: string }).value,
    program: (program as { value: string }).value,
    slackChannelId: asStringOrNull(row.value.slack_channel_id),
    slackChannelName: asStringOrNull(row.value.slack_channel_name),
    slackChannelUrl: asStringOrNull(row.value.slack_channel_url),
    driveSheetId: asStringOrNull(row.value.drive_sheet_id),
    driveSheetUrl: asStringOrNull(row.value.drive_sheet_url),
    hasLaunched: (hasLaunched as { value: boolean }).value,
    deliveryStatus: (deliveryStatus as { value: DeliveryStatus }).value,
    lastActivityAt: asIsoOrNull(row.value.last_activity_at),
    salesReportedCount: (salesReportedCount as { value: number }).value,
    salesSources: (salesSources as { value: readonly string[] }).value,
    statusSummary: asStringOrNull(row.value.status_summary),
    weeksWithMetricsCount: (weeksWithMetricsCount as { value: number }).value,
    latestWeekStart: (latestWeekStart as { value: string | null }).value,
    openAlertsCount: (openAlertsCount as { value: number }).value,
    criticalAlertsCount: (criticalAlertsCount as { value: number }).value,
    lastDecisionDate: (lastDecisionDate as { value: string | null }).value,
    lastDecisionTitle: asStringOrNull(row.value.last_decision_title),
    lastDecisionSummary: asStringOrNull(row.value.last_decision_summary),
  });
}

export function mapDeliveryAlert(input: unknown): Result<DeliveryAlert, MappingError> {
  const row = requireRow(input, "v_delivery_alerts");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const clientId = asString(row.value.client_id, "client_id");
  const clientName = asString(row.value.client_name, "client_name");
  const program = asString(row.value.program ?? "", "program");
  const deliveryStatus = asEnum(row.value.delivery_status, DELIVERY_STATUSES, "delivery_status");
  const mentorCode = asString(row.value.mentor_code, "mentor_code");
  const mentorName = asString(row.value.mentor_name, "mentor_name");
  const severity = asEnum(row.value.severity, ALERT_SEVERITIES, "severity");
  const title = asString(row.value.title, "title");
  const description = asString(row.value.description, "description");
  const detectedAt = asString(row.value.detected_at, "detected_at");
  const status = asEnum(row.value.status, ALERT_STATUSES, "status");
  for (const result of [
    id,
    clientId,
    clientName,
    program,
    deliveryStatus,
    mentorCode,
    mentorName,
    severity,
    title,
    description,
    detectedAt,
    status,
  ]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    clientId: (clientId as { value: string }).value,
    clientName: (clientName as { value: string }).value,
    program: (program as { value: string }).value,
    deliveryStatus: (deliveryStatus as { value: DeliveryStatus }).value,
    mentorCode: (mentorCode as { value: string }).value,
    mentorName: (mentorName as { value: string }).value,
    severity: (severity as { value: AlertSeverity }).value,
    title: (title as { value: string }).value,
    description: (description as { value: string }).value,
    slackPermalink: asStringOrNull(row.value.slack_permalink),
    detectedAt: (detectedAt as { value: string }).value,
    status: (status as { value: AlertStatus }).value,
  });
}

export function mapMetricBenchmark(input: unknown): Result<MetricBenchmark, MappingError> {
  const row = requireRow(input, "delivery_metric_benchmarks");
  if (!row.ok) return row;
  const metricKey = asString(row.value.metric_key, "metric_key");
  const metricLabel = asString(row.value.metric_label, "metric_label");
  const unit = asString(row.value.unit, "unit");
  const direction = asEnum(row.value.direction, METRIC_DIRECTIONS, "direction");
  const redLimit = asNumberOrNull(row.value.red_limit, "red_limit");
  const yellowLimit = asNumberOrNull(row.value.yellow_limit, "yellow_limit");
  const greenLimit = asNumberOrNull(row.value.green_limit, "green_limit");
  const blueLimit = asNumberOrNull(row.value.blue_limit, "blue_limit");
  const sortOrder = asNumber(row.value.sort_order, "sort_order");
  for (const result of [metricKey, metricLabel, unit, direction, redLimit, yellowLimit, greenLimit, blueLimit, sortOrder]) {
    if (!result.ok) return result;
  }
  return ok({
    metricKey: (metricKey as { value: string }).value,
    metricLabel: (metricLabel as { value: string }).value,
    unit: (unit as { value: string }).value,
    direction: (direction as { value: MetricDirection }).value,
    redLimit: (redLimit as { value: number | null }).value,
    yellowLimit: (yellowLimit as { value: number | null }).value,
    greenLimit: (greenLimit as { value: number | null }).value,
    blueLimit: (blueLimit as { value: number | null }).value,
    sortOrder: (sortOrder as { value: number }).value,
    notes: asStringOrNull(row.value.notes),
  });
}

export function mapClientWeeklyMetrics(input: unknown): Result<ClientWeeklyMetrics, MappingError> {
  const row = requireRow(input, "delivery_client_weekly_metrics");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const clientId = asString(row.value.client_id, "client_id");
  const weekStart = asDateOnly(row.value.week_start, "week_start");
  const weekLabel = asString(row.value.week_label, "week_label");
  const metricsObject = asJsonObject(row.value.metrics, "metrics");
  if (!metricsObject.ok) return metricsObject;
  const metrics = mapMetricValues(metricsObject.value, "metrics");
  const statuses = mapMetricStatuses(row.value.statuses, "statuses");
  for (const result of [id, clientId, weekStart, weekLabel, metrics, statuses]) {
    if (!result.ok) return result;
  }
  const ticket = extractTicket(metricsObject.value);
  return ok({
    id: (id as { value: string }).value,
    clientId: (clientId as { value: string }).value,
    weekStart: (weekStart as { value: string }).value,
    weekLabel: (weekLabel as { value: string }).value,
    metrics: (metrics as { value: WeeklyMetricValues }).value,
    statuses: (statuses as { value: WeeklyMetricStatuses }).value,
    notes: asStringOrNull(row.value.notes),
    ticketEur: ticket.ticketEur,
    ticketIsDefault: ticket.ticketIsDefault,
  });
}

const MONTHLY_METRIC_FIELDS = [
  "inversion_eur",
  "nuevos_seguidores",
  "coste_seguidor",
  "visitas_perfil",
  "coste_visitante",
  "pct_visita_seguidor",
  "ofertas_llamada",
  "tasa_oferta",
  "ofertas_aceptadas",
  "tasa_aceptacion",
  "llamadas",
  "coste_llamada",
  "cpll_relativo",
  "ventas",
  "tasa_cierre",
  "cac_relativo",
  "ticket_eur",
] as const;

export function mapClientMonthlyMetrics(input: unknown): Result<ClientMonthlyMetrics, MappingError> {
  const row = requireRow(input, "v_delivery_client_monthly_metrics");
  if (!row.ok) return row;
  const clientId = asString(row.value.client_id, "client_id");
  const monthKey = asString(row.value.month_key, "month_key");
  const monthStart = asDateOnly(row.value.month_start, "month_start");
  const weeksCount = asNumber(row.value.weeks_count, "weeks_count");
  const ticketEur = asNumberOrNull(row.value.ticket_eur, "ticket_eur");
  const ticketIsDefault = asBoolean(row.value.ticket_is_default, "ticket_is_default");
  const statuses = mapMetricStatuses(row.value.statuses, "statuses");
  for (const result of [clientId, monthKey, monthStart, weeksCount, ticketEur, ticketIsDefault, statuses]) {
    if (!result.ok) return result;
  }
  if (!/^\d{4}-\d{2}$/.test((monthKey as { value: string }).value)) {
    return err({ code: "mapping", message: `month_key inválido: ${(monthKey as { value: string }).value}` });
  }
  const metrics: Record<string, number | null> = {};
  for (const field of MONTHLY_METRIC_FIELDS) {
    metrics[field] = asMetricNumber(row.value[field]);
  }
  return ok({
    clientId: (clientId as { value: string }).value,
    monthKey: (monthKey as { value: string }).value,
    monthStart: (monthStart as { value: string }).value,
    weeksCount: (weeksCount as { value: number }).value,
    ticketEur: (ticketEur as { value: number | null }).value,
    ticketIsDefault: (ticketIsDefault as { value: boolean }).value,
    metrics,
    statuses: (statuses as { value: WeeklyMetricStatuses }).value,
  });
}

export function mapClientDecision(input: unknown): Result<ClientDecision, MappingError> {
  const row = requireRow(input, "delivery_client_decisions");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const clientId = asString(row.value.client_id, "client_id");
  const mentorCode = asString(row.value.mentor_code, "mentor_code");
  const decisionDate = asDateOnly(row.value.decision_date, "decision_date");
  const title = asString(row.value.title, "title");
  const summary = asString(row.value.summary, "summary");
  for (const result of [id, clientId, mentorCode, decisionDate, title, summary]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    clientId: (clientId as { value: string }).value,
    mentorCode: (mentorCode as { value: string }).value,
    decisionDate: (decisionDate as { value: string }).value,
    title: (title as { value: string }).value,
    summary: (summary as { value: string }).value,
    slackPermalink: asStringOrNull(row.value.slack_permalink),
  });
}

export function mapAuditRequest(input: unknown): Result<AuditRequest, MappingError> {
  const row = requireRow(input, "delivery_audit_requests");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const clientId = asString(row.value.client_id, "client_id");
  const requestedBy = asString(row.value.requested_by, "requested_by");
  const requestedAt = asString(row.value.requested_at, "requested_at");
  const targetBot = asString(row.value.target_bot, "target_bot");
  const promptPayload = asString(row.value.prompt_payload, "prompt_payload");
  const status = asEnum(row.value.status, AUDIT_REQUEST_STATUSES, "status");
  for (const result of [id, clientId, requestedBy, requestedAt, targetBot, promptPayload, status]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    clientId: (clientId as { value: string }).value,
    requestedBy: (requestedBy as { value: string }).value,
    requestedAt: (requestedAt as { value: string }).value,
    targetBot: (targetBot as { value: string }).value,
    promptPayload: (promptPayload as { value: string }).value,
    status: (status as { value: AuditRequestStatus }).value,
  });
}
