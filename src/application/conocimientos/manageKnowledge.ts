import type { KnowledgeResource } from "../../domain/conocimientos/entities";
import { validateKnowledgeDraft, type KnowledgeDraft } from "../../domain/conocimientos/url";
import { err, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { ConocimientosRepository } from "./ports";

export async function addKnowledgeResource(
  repository: ConocimientosRepository,
  draft: KnowledgeDraft,
): Promise<Result<KnowledgeResource, AppError>> {
  const validated = validateKnowledgeDraft(draft);
  if (!validated.ok) {
    return err({ code: "mapping", message: validated.error.message });
  }
  return repository.insert(validated.value);
}

export async function archiveKnowledgeResource(
  repository: ConocimientosRepository,
  id: string,
): Promise<Result<string, AppError>> {
  if (!id.trim()) {
    return err({ code: "mapping", message: "Falta el identificador del recurso." });
  }
  return repository.archive(id);
}
