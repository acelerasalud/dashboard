import { isAlertStatus } from "../../domain/entrega/labels";
import type { AlertStatus } from "../../domain/entrega/entities";
import { err, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { EntregaRepository } from "./ports";

export async function updateDeliveryAlertStatus(
  repository: EntregaRepository,
  input: { id: string; from: string; to: string },
): Promise<Result<AlertStatus, AppError>> {
  if (!input.id.trim()) {
    return err({ code: "mapping", message: "Falta el identificador de la alerta." });
  }
  if (!isAlertStatus(input.to)) {
    return err({ code: "mapping", message: `Estado de alerta no permitido: ${input.to}` });
  }
  if (input.from === input.to) {
    return { ok: true, value: input.to };
  }
  return repository.updateAlertStatus(input.id, input.to);
}
