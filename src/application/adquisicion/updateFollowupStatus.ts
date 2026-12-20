import type { CallFollowupStatus, ZeroChatsStatus } from "../../domain/adquisicion/entities";
import {
  validateCallFollowupTransition,
  validateZeroChatsTransition,
} from "../../domain/adquisicion/status";
import { err, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { AdquisicionRepository } from "./ports";

export async function updateZeroChatsStatus(
  repository: AdquisicionRepository,
  input: { id: string; from: string; to: string },
): Promise<Result<ZeroChatsStatus, AppError>> {
  if (!input.id.trim()) {
    return err({ code: "mapping", message: "Falta el identificador del lead de ZeroChats." });
  }
  const transition = validateZeroChatsTransition(input.from, input.to);
  if (!transition.ok) {
    return err({ code: "mapping", message: transition.error.message });
  }
  if (input.from === input.to) {
    return { ok: true, value: transition.value };
  }
  return repository.updateZeroChatsStatus(input.id, transition.value);
}

export async function updateCallFollowupStatus(
  repository: AdquisicionRepository,
  input: { id: string; from: string; to: string },
): Promise<Result<CallFollowupStatus, AppError>> {
  if (!input.id.trim()) {
    return err({ code: "mapping", message: "Falta el identificador del seguimiento de llamada." });
  }
  const transition = validateCallFollowupTransition(input.from, input.to);
  if (!transition.ok) {
    return err({ code: "mapping", message: transition.error.message });
  }
  if (input.from === input.to) {
    return { ok: true, value: transition.value };
  }
  return repository.updateCallFollowupStatus(input.id, transition.value);
}
