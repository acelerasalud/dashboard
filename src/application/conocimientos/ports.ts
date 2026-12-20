import type { Result } from "../../domain/shared/Result";
import type { KnowledgeResource, NewKnowledgeResourceInput } from "../../domain/conocimientos/entities";
import type { AppError } from "../caja-ventas/dtos";
import type { ConocimientosSnapshot } from "./dtos";

export interface ConocimientosRepository {
  load(): Promise<Result<ConocimientosSnapshot, AppError>>;
  insert(input: NewKnowledgeResourceInput): Promise<Result<KnowledgeResource, AppError>>;
  archive(id: string): Promise<Result<string, AppError>>;
}
