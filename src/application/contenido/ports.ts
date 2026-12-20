import type { Result } from "../../domain/shared/Result";
import type { BotCreationStatus, FathomIdeaStatus } from "../../domain/contenido/entities";
import type { AppError } from "../caja-ventas/dtos";
import type { ContenidoSnapshot } from "./dtos";

export interface ContenidoRepository {
  load(): Promise<Result<ContenidoSnapshot, AppError>>;
  updateBotCreationStatus(id: string, status: BotCreationStatus): Promise<Result<BotCreationStatus, AppError>>;
  updateFathomIdeaStatus(id: string, status: FathomIdeaStatus): Promise<Result<FathomIdeaStatus, AppError>>;
}
