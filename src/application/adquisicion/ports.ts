import type { Result } from "../../domain/shared/Result";
import type { CallFollowupStatus, ZeroChatsStatus } from "../../domain/adquisicion/entities";
import type { AppError } from "../caja-ventas/dtos";
import type { AdquisicionSnapshot } from "./dtos";

export interface AdquisicionRepository {
  load(): Promise<Result<AdquisicionSnapshot, AppError>>;
  updateZeroChatsStatus(id: string, status: ZeroChatsStatus): Promise<Result<ZeroChatsStatus, AppError>>;
  updateCallFollowupStatus(id: string, status: CallFollowupStatus): Promise<Result<CallFollowupStatus, AppError>>;
}
