import type { BotCreationStatus, FathomIdeaStatus } from "../../domain/contenido/entities";
import {
  validateBotCreationTransition,
  validateFathomIdeaTransition,
} from "../../domain/contenido/status";
import { err, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { ContenidoRepository } from "./ports";

export async function updateBotCreationStatus(
  repository: ContenidoRepository,
  input: { id: string; from: string; to: string },
): Promise<Result<BotCreationStatus, AppError>> {
  if (!input.id.trim()) {
    return err({ code: "mapping", message: "Falta el identificador de la creación de contenido." });
  }
  const transition = validateBotCreationTransition(input.from, input.to);
  if (!transition.ok) {
    return err({ code: "mapping", message: transition.error.message });
  }
  if (input.from === input.to) {
    return { ok: true, value: transition.value };
  }
  return repository.updateBotCreationStatus(input.id, transition.value);
}

export async function updateFathomIdeaStatus(
  repository: ContenidoRepository,
  input: { id: string; from: string; to: string },
): Promise<Result<FathomIdeaStatus, AppError>> {
  if (!input.id.trim()) {
    return err({ code: "mapping", message: "Falta el identificador de la idea de Fathom." });
  }
  const transition = validateFathomIdeaTransition(input.from, input.to);
  if (!transition.ok) {
    return err({ code: "mapping", message: transition.error.message });
  }
  if (input.from === input.to) {
    return { ok: true, value: transition.value };
  }
  return repository.updateFathomIdeaStatus(input.id, transition.value);
}
