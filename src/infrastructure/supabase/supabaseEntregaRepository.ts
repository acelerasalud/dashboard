import type { CreateAuditRequestInput, EntregaRepository } from "../../application/entrega/ports";
import type { EntregaSnapshot } from "../../application/entrega/dtos";
import type { AppError } from "../../application/caja-ventas/dtos";
import type { AlertStatus, AuditRequest, DeliveryClientDetail } from "../../domain/entrega/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromMapping, fromPostgrest } from "./errors";
import { firstRpcRow, mapMany } from "./mappers";
import {
  mapAuditRequest,
  mapClientDecision,
  mapClientMonthlyMetrics,
  mapClientWeeklyMetrics,
  mapDeliveryAlert,
  mapDeliveryClient,
  mapDeliveryGlobalSummary,
  mapDeliveryMentorSummary,
  mapMetricBenchmark,
} from "./entregaMappers";

export class SupabaseEntregaRepository implements EntregaRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async load(): Promise<Result<EntregaSnapshot, AppError>> {
    const [summary, mentors, clients, alerts, benchmarks] = await Promise.all([
      this.client.from("v_delivery_global_summary").select("*").maybeSingle(),
      this.client.from("v_delivery_mentor_summary").select("*").order("sort_order"),
      this.client.from("v_delivery_clients").select("*"),
      this.client.from("v_delivery_alerts").select("*"),
      this.client.from("delivery_metric_benchmarks").select("*").order("sort_order"),
    ]);

    const firstError = [summary, mentors, clients, alerts, benchmarks].find((result) => result.error);
    if (firstError?.error) {
      return err(fromPostgrest(firstError.error.message, firstError.error.code));
    }

    const summaryRow = firstRpcRow(summary.data);
    if (!summaryRow) {
      return err({ code: "not_found", message: "No hay resumen de control de entrega en Supabase." });
    }
    const mappedSummary = mapDeliveryGlobalSummary(summaryRow);
    if (!mappedSummary.ok) return err(fromMapping(mappedSummary.error));
    const mappedMentors = mapMany(mentors.data ?? [], mapDeliveryMentorSummary, "v_delivery_mentor_summary");
    if (!mappedMentors.ok) return err(fromMapping(mappedMentors.error));
    const mappedClients = mapMany(clients.data ?? [], mapDeliveryClient, "v_delivery_clients");
    if (!mappedClients.ok) return err(fromMapping(mappedClients.error));
    const mappedAlerts = mapMany(alerts.data ?? [], mapDeliveryAlert, "v_delivery_alerts");
    if (!mappedAlerts.ok) return err(fromMapping(mappedAlerts.error));
    const mappedBenchmarks = mapMany(benchmarks.data ?? [], mapMetricBenchmark, "delivery_metric_benchmarks");
    if (!mappedBenchmarks.ok) return err(fromMapping(mappedBenchmarks.error));

    return ok({
      summary: mappedSummary.value,
      mentors: mappedMentors.value,
      clients: mappedClients.value,
      alerts: mappedAlerts.value,
      benchmarks: mappedBenchmarks.value,
    });
  }

  async loadClientDetail(clientId: string): Promise<Result<DeliveryClientDetail, AppError>> {
    const [client, weeks, months, decisions, alerts, audits, benchmarks] = await Promise.all([
      this.client.from("v_delivery_clients").select("*").eq("id", clientId).maybeSingle(),
      this.client
        .from("delivery_client_weekly_metrics")
        .select("*")
        .eq("client_id", clientId)
        .order("week_start", { ascending: false }),
      this.client
        .from("v_delivery_client_monthly_metrics")
        .select("*")
        .eq("client_id", clientId)
        .order("month_start", { ascending: false }),
      this.client
        .from("delivery_client_decisions")
        .select("*")
        .eq("client_id", clientId)
        .order("decision_date", { ascending: false }),
      this.client.from("v_delivery_alerts").select("*").eq("client_id", clientId),
      this.client
        .from("delivery_audit_requests")
        .select("*")
        .eq("client_id", clientId)
        .order("requested_at", { ascending: false }),
      this.client.from("delivery_metric_benchmarks").select("*").order("sort_order"),
    ]);

    const firstError = [client, weeks, months, decisions, alerts, audits, benchmarks].find((result) => result.error);
    if (firstError?.error) {
      return err(fromPostgrest(firstError.error.message, firstError.error.code));
    }
    if (!client.data) {
      return err({ code: "not_found", message: "No se encontró la ficha del alumno." });
    }

    const mappedClient = mapDeliveryClient(client.data);
    if (!mappedClient.ok) return err(fromMapping(mappedClient.error));
    const mappedWeeks = mapMany(weeks.data ?? [], mapClientWeeklyMetrics, "delivery_client_weekly_metrics");
    if (!mappedWeeks.ok) return err(fromMapping(mappedWeeks.error));
    const mappedMonths = mapMany(months.data ?? [], mapClientMonthlyMetrics, "v_delivery_client_monthly_metrics");
    if (!mappedMonths.ok) return err(fromMapping(mappedMonths.error));
    const mappedDecisions = mapMany(decisions.data ?? [], mapClientDecision, "delivery_client_decisions");
    if (!mappedDecisions.ok) return err(fromMapping(mappedDecisions.error));
    const mappedAlerts = mapMany(alerts.data ?? [], mapDeliveryAlert, "v_delivery_alerts");
    if (!mappedAlerts.ok) return err(fromMapping(mappedAlerts.error));
    const mappedAudits = mapMany(audits.data ?? [], mapAuditRequest, "delivery_audit_requests");
    if (!mappedAudits.ok) return err(fromMapping(mappedAudits.error));
    const mappedBenchmarks = mapMany(benchmarks.data ?? [], mapMetricBenchmark, "delivery_metric_benchmarks");
    if (!mappedBenchmarks.ok) return err(fromMapping(mappedBenchmarks.error));

    return ok({
      client: mappedClient.value,
      weeks: mappedWeeks.value,
      months: mappedMonths.value,
      decisions: mappedDecisions.value,
      alerts: mappedAlerts.value,
      auditRequests: mappedAudits.value,
      benchmarks: mappedBenchmarks.value,
    });
  }

  async updateAlertStatus(id: string, status: AlertStatus): Promise<Result<AlertStatus, AppError>> {
    const { data, error } = await this.client
      .from("delivery_alerts")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id, status")
      .maybeSingle();
    if (error) {
      return err(fromPostgrest(error.message, error.code));
    }
    if (!data) {
      return err({
        code: "unauthorized",
        message: "No se pudo actualizar el estado de la alerta. Revisa el rol o recarga la lista.",
      });
    }
    return ok(status);
  }

  async createAuditRequest(input: CreateAuditRequestInput): Promise<Result<AuditRequest, AppError>> {
    const { data, error } = await this.client
      .from("delivery_audit_requests")
      .insert({
        client_id: input.clientId,
        requested_by: input.requestedBy,
        target_bot: input.targetBot,
        prompt_payload: input.promptPayload,
        status: "pendiente",
      })
      .select("*")
      .maybeSingle();
    if (error) {
      return err(fromPostgrest(error.message, error.code));
    }
    if (!data) {
      return err({
        code: "unauthorized",
        message: "No se pudo registrar la solicitud.",
      });
    }
    const mapped = mapAuditRequest(data);
    return mapped.ok ? ok(mapped.value) : err(fromMapping(mapped.error));
  }
}
