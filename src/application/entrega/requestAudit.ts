import {
  ENTREGO_BOT,
  buildEntregoAuditPayload,
  buildEntregoCopyPrompt,
  serializeEntregoAuditPayload,
  type EntregoAuditContext,
} from "../../domain/entrega/audit";
import type { AuditRequest } from "../../domain/entrega/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { EntregaRepository } from "./ports";

export type PreparedEntregoAudit = {
  readonly payload: ReturnType<typeof buildEntregoAuditPayload>;
  readonly promptPayload: string;
  readonly copyPrompt: string;
};

export function prepareEntregoAudit(context: EntregoAuditContext): PreparedEntregoAudit {
  const payload = buildEntregoAuditPayload(context);
  return {
    payload,
    promptPayload: serializeEntregoAuditPayload(payload),
    copyPrompt: buildEntregoCopyPrompt(payload),
  };
}

export async function requestEntregoAudit(
  repository: EntregaRepository,
  context: EntregoAuditContext,
): Promise<Result<{ request: AuditRequest; copyPrompt: string }, AppError>> {
  if (!context.client.id.trim()) {
    return err({ code: "mapping", message: "Falta el alumno para solicitar la auditoría." });
  }
  if (!context.requestedBy.trim()) {
    return err({ code: "mapping", message: "Falta el usuario que solicita la auditoría." });
  }
  const prepared = prepareEntregoAudit(context);
  if (prepared.payload.target_bot !== ENTREGO_BOT) {
    return err({ code: "mapping", message: "El destinatario de la auditoría debe ser ENTREGO." });
  }
  const created = await repository.createAuditRequest({
    clientId: context.client.id,
    requestedBy: context.requestedBy,
    promptPayload: prepared.promptPayload,
    targetBot: ENTREGO_BOT,
  });
  if (!created.ok) {
    return created;
  }
  return ok({ request: created.value, copyPrompt: prepared.copyPrompt });
}
