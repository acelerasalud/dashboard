import { rankIgWinners } from "../../domain/contenido/winners";
import { ok, type Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { ContenidoSnapshot } from "./dtos";
import type { ContenidoRepository } from "./ports";

export async function loadContenido(
  repository: ContenidoRepository,
): Promise<Result<ContenidoSnapshot, AppError>> {
  const loaded = await repository.load();
  if (!loaded.ok) {
    return loaded;
  }
  return ok({
    ...loaded.value,
    igWinners: rankIgWinners(loaded.value.igWinners),
  });
}
