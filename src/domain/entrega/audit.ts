import type { DeliveryAlert, DeliveryClient, ClientDecision, ClientWeeklyMetrics } from "./entities";

export const ENTREGO_BOT = "ENTREGO";
export const RASTREO_METRICAS_BOT = "RASTREO_METRICAS";
export const DEFAULT_TRACKING_TICKET_EUR = 500;

export const METRICS_TRACKING_CONFIRMATION =
  "Rastreo de métricas solicitado: Grok Bot buscará el Drive en su canal de Slack y cargará sus métricas aquí";

export type EntregoAuditContext = {
  readonly client: DeliveryClient;
  readonly latestWeek: ClientWeeklyMetrics | null;
  readonly decisions: readonly ClientDecision[];
  readonly alerts: readonly DeliveryAlert[];
  readonly requestedBy: string;
};

export type EntregoAuditPayload = {
  readonly target_bot: typeof ENTREGO_BOT;
  readonly requested_by: string;
  readonly request: string;
  readonly client: {
    readonly id: string;
    readonly name: string;
    readonly mentor_code: string;
    readonly mentor_name: string;
    readonly program: string;
    readonly delivery_status: string;
    readonly has_launched: boolean;
    readonly slack_channel_name: string | null;
    readonly slack_channel_url: string | null;
    readonly drive_sheet_url: string | null;
    readonly last_activity_at: string | null;
    readonly sales_reported_count: number;
    readonly sales_sources: readonly string[];
    readonly status_summary: string | null;
    readonly weeks_with_metrics_count: number;
    readonly latest_week_start: string | null;
  };
  readonly latest_week: {
    readonly week_start: string;
    readonly week_label: string;
    readonly metrics: ClientWeeklyMetrics["metrics"];
    readonly statuses: ClientWeeklyMetrics["statuses"];
    readonly notes: string | null;
  } | null;
  readonly open_alerts: readonly {
    readonly severity: string;
    readonly title: string;
    readonly status: string;
  }[];
  readonly recent_decisions: readonly {
    readonly decision_date: string;
    readonly title: string;
    readonly summary: string;
  }[];
};

export function buildEntregoAuditPayload(context: EntregoAuditContext): EntregoAuditPayload {
  const openAlerts = context.alerts.filter((alert) => alert.status === "abierta" || alert.status === "en_curso");
  return {
    target_bot: ENTREGO_BOT,
    requested_by: context.requestedBy,
    request: "Auditoría e informe completo del alumno",
    client: {
      id: context.client.id,
      name: context.client.clientName,
      mentor_code: context.client.mentorCode,
      mentor_name: context.client.mentorName,
      program: context.client.program,
      delivery_status: context.client.deliveryStatus,
      has_launched: context.client.hasLaunched,
      slack_channel_name: context.client.slackChannelName,
      slack_channel_url: context.client.slackChannelUrl,
      drive_sheet_url: context.client.driveSheetUrl,
      last_activity_at: context.client.lastActivityAt,
      sales_reported_count: context.client.salesReportedCount,
      sales_sources: context.client.salesSources,
      status_summary: context.client.statusSummary,
      weeks_with_metrics_count: context.client.weeksWithMetricsCount,
      latest_week_start: context.client.latestWeekStart,
    },
    latest_week: context.latestWeek
      ? {
          week_start: context.latestWeek.weekStart,
          week_label: context.latestWeek.weekLabel,
          metrics: context.latestWeek.metrics,
          statuses: context.latestWeek.statuses,
          notes: context.latestWeek.notes,
        }
      : null,
    open_alerts: openAlerts.map((alert) => ({
      severity: alert.severity,
      title: alert.title,
      status: alert.status,
    })),
    recent_decisions: context.decisions.slice(0, 5).map((decision) => ({
      decision_date: decision.decisionDate,
      title: decision.title,
      summary: decision.summary,
    })),
  };
}

export function serializeEntregoAuditPayload(payload: EntregoAuditPayload): string {
  return JSON.stringify(payload, null, 2);
}

export type MetricsTrackingContext = {
  readonly client: DeliveryClient;
  readonly requestedBy: string;
};

export type MetricsTrackingPayload = {
  readonly marker: "[RASTREO_METRICAS]";
  readonly target_bot: typeof RASTREO_METRICAS_BOT;
  readonly requested_by: string;
  readonly client_id: string;
  readonly client_name: string;
  readonly mentor_code: string;
  readonly mentor_name: string;
  readonly slack_channel_id: string | null;
  readonly slack_channel_name: string | null;
  readonly slack_channel_url: string | null;
  readonly drive_sheet_id: string | null;
  readonly default_ticket_eur: typeof DEFAULT_TRACKING_TICKET_EUR;
  readonly instruction: string;
};

export function needsMetricsTracking(input: {
  readonly driveSheetId: string | null;
  readonly weeksCount: number;
  readonly monthsCount: number;
}): boolean {
  return (input.weeksCount === 0 && input.monthsCount === 0) || !input.driveSheetId;
}

export function latestMetricsTrackingRequest<T extends { targetBot: string; requestedAt: string }>(
  requests: readonly T[],
): T | null {
  const tracking = requests
    .filter((request) => request.targetBot === RASTREO_METRICAS_BOT)
    .slice()
    .sort((left, right) => (left.requestedAt < right.requestedAt ? 1 : left.requestedAt > right.requestedAt ? -1 : 0));
  return tracking[0] ?? null;
}

export function canRequestMetricsTracking(
  latest: { readonly status: string } | null,
): boolean {
  if (!latest) {
    return true;
  }
  return latest.status === "completada";
}

export function metricsTrackingButtonState(input: {
  readonly driveSheetId: string | null;
  readonly weeksCount: number;
  readonly monthsCount: number;
  readonly latestStatus: string | null;
}): {
  readonly visible: boolean;
  readonly enabled: boolean;
  readonly latestStatus: string | null;
} {
  const visible = needsMetricsTracking(input);
  return {
    visible,
    enabled: visible && canRequestMetricsTracking(input.latestStatus ? { status: input.latestStatus } : null),
    latestStatus: input.latestStatus,
  };
}

export function buildMetricsTrackingPayload(context: MetricsTrackingContext): MetricsTrackingPayload {
  return {
    marker: "[RASTREO_METRICAS]",
    target_bot: RASTREO_METRICAS_BOT,
    requested_by: context.requestedBy,
    client_id: context.client.id,
    client_name: context.client.clientName,
    mentor_code: context.client.mentorCode,
    mentor_name: context.client.mentorName,
    slack_channel_id: context.client.slackChannelId,
    slack_channel_name: context.client.slackChannelName,
    slack_channel_url: context.client.slackChannelUrl,
    drive_sheet_id: context.client.driveSheetId,
    default_ticket_eur: DEFAULT_TRACKING_TICKET_EUR,
    instruction:
      "Entra en el Slack de esta persona, busca su Google Drive con las métricas y sincronízalas en Supabase. Si no consta el ticket real, aplica 500 € por defecto.",
  };
}

export function serializeMetricsTrackingPayload(payload: MetricsTrackingPayload): string {
  return [
    payload.marker,
    `Alumno: ${payload.client_name}`,
    `Mentor: ${payload.mentor_name} (${payload.mentor_code})`,
    `slack_channel_id: ${payload.slack_channel_id ?? "sin canal"}`,
    `slack_channel_name: ${payload.slack_channel_name ?? "sin nombre"}`,
    `slack_channel_url: ${payload.slack_channel_url ?? "sin URL"}`,
    `drive_sheet_id: ${payload.drive_sheet_id ?? "sin hoja detectada"}`,
    `Ticket por defecto: ${payload.default_ticket_eur} €`,
    payload.instruction,
    "",
    JSON.stringify(payload, null, 2),
  ].join("\n");
}

export function buildEntregoCopyPrompt(payload: EntregoAuditPayload): string {
  const lines = [
    `@${ENTREGO_BOT} auditoría e informe completo`,
    `Alumno: ${payload.client.name}`,
    `Mentor: ${payload.client.mentor_name}`,
    `Programa: ${payload.client.program}`,
    `Estado: ${payload.client.delivery_status}`,
    `Slack: ${payload.client.slack_channel_url ?? payload.client.slack_channel_name ?? "sin canal"}`,
    `Sheet: ${payload.client.drive_sheet_url ?? "sin hoja sincronizada"}`,
    `Ventas reportadas: ${payload.client.sales_reported_count}`,
    `Semanas con métricas: ${payload.client.weeks_with_metrics_count}`,
    payload.client.status_summary ? `Resumen: ${payload.client.status_summary}` : "Resumen: sin resumen de estado",
    payload.latest_week
      ? `Última semana (${payload.latest_week.week_label}): ${JSON.stringify(payload.latest_week.metrics)}`
      : "Última semana: sin métricas sincronizadas",
    payload.open_alerts.length > 0
      ? `Alertas abiertas: ${payload.open_alerts.map((alert) => `${alert.severity} · ${alert.title}`).join(" | ")}`
      : "Alertas abiertas: ninguna",
    "",
    "Contexto estructurado:",
    serializeEntregoAuditPayload(payload),
  ];
  return lines.join("\n");
}
