import { sortKnowledgeResources } from "../../domain/conocimientos/filters";
import { ok, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { ConocimientosSnapshot } from "./dtos";
import type { ConocimientosRepository } from "./ports";

export async function loadConocimientos(
  repository: ConocimientosRepository,
): Promise<Result<ConocimientosSnapshot, AppError>> {
  const loaded = await repository.load();
  if (!loaded.ok) {
    return loaded;
  }
  return ok({
    summary: loaded.value.summary,
    resources: sortKnowledgeResources(loaded.value.resources),
  });
}
