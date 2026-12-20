import { computeAcquisitionSummary } from "../../domain/adquisicion/filters";
import type { Result } from "../../domain/shared/Result";
import { ok } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { AdquisicionSnapshot } from "./dtos";
import type { AdquisicionRepository } from "./ports";

export async function loadAdquisicion(
  repository: AdquisicionRepository,
): Promise<Result<AdquisicionSnapshot, AppError>> {
  const loaded = await repository.load();
  if (!loaded.ok) {
    return loaded;
  }
  return ok({
    ...loaded.value,
    summary: computeAcquisitionSummary(
      loaded.value.zerochats,
      loaded.value.calls,
      loaded.value.summary.lastSyncedAt,
    ),
  });
}
