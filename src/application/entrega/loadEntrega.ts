import type { DeliveryClientDetail } from "../../domain/entrega/entities";
import { computeDeliverySummary, computeMentorSummaries } from "../../domain/entrega/metrics";
import { ok, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { EntregaSnapshot } from "./dtos";
import type { EntregaRepository } from "./ports";

export async function loadEntrega(
  repository: EntregaRepository,
): Promise<Result<EntregaSnapshot, AppError>> {
  const loaded = await repository.load();
  if (!loaded.ok) {
    return loaded;
  }
  return ok({
    ...loaded.value,
    summary: computeDeliverySummary(loaded.value.clients, loaded.value.alerts, loaded.value.summary.lastSyncedAt),
    mentors: computeMentorSummaries(loaded.value.mentors, loaded.value.clients, loaded.value.alerts),
  });
}

export async function loadEntregaClientDetail(
  repository: EntregaRepository,
  clientId: string,
): Promise<Result<DeliveryClientDetail, AppError>> {
  if (!clientId.trim()) {
    return { ok: false, error: { code: "mapping", message: "Falta el identificador del alumno." } };
  }
  return repository.loadClientDetail(clientId);
}
