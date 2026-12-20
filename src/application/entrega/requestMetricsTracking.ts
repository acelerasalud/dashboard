import {
  RASTREO_METRICAS_BOT,
  buildMetricsTrackingPayload,
  canRequestMetricsTracking,
  latestMetricsTrackingRequest,
  needsMetricsTracking,
  serializeMetricsTrackingPayload,
  type MetricsTrackingContext,
} from "../../domain/entrega/audit";
import type { AuditRequest, DeliveryClientDetail } from "../../domain/entrega/entities";
import { err, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { EntregaRepository } from "./ports";

export function prepareMetricsTracking(context: MetricsTrackingContext): {
  readonly payload: ReturnType<typeof buildMetricsTrackingPayload>;
  readonly promptPayload: string;
} {
  const payload = buildMetricsTrackingPayload(context);
  return {
    payload,
    promptPayload: serializeMetricsTrackingPayload(payload),
  };
}

export async function requestMetricsTracking(
  repository: EntregaRepository,
  detail: Pick<DeliveryClientDetail, "client" | "weeks" | "months" | "auditRequests">,
  requestedBy: string,
): Promise<Result<AuditRequest, AppError>> {
  if (!detail.client.id.trim()) {
    return err({ code: "mapping", message: "Falta el alumno para solicitar el rastreo de métricas." });
  }
  if (!requestedBy.trim()) {
    return err({ code: "mapping", message: "Falta el usuario que solicita el rastreo de métricas." });
  }
  if (
    !needsMetricsTracking({
      driveSheetId: detail.client.driveSheetId,
      weeksCount: detail.weeks.length,
      monthsCount: detail.months.length,
    })
  ) {
    return err({
      code: "mapping",
      message: "Este alumno ya tiene hoja y métricas sincronizadas.",
    });
  }
  const latest = latestMetricsTrackingRequest(detail.auditRequests);
  if (!canRequestMetricsTracking(latest)) {
    return err({
      code: "mapping",
      message: `Ya hay un rastreo de métricas ${latest?.status ?? "pendiente"} para este alumno.`,
    });
  }
  const prepared = prepareMetricsTracking({ client: detail.client, requestedBy });
  if (prepared.payload.target_bot !== RASTREO_METRICAS_BOT) {
    return err({ code: "mapping", message: "El destinatario del rastreo debe ser RASTREO_METRICAS." });
  }
  return repository.createAuditRequest({
    clientId: detail.client.id,
    requestedBy,
    promptPayload: prepared.promptPayload,
    targetBot: RASTREO_METRICAS_BOT,
  });
}
