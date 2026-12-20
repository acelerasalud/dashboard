import type { Result } from "../../domain/shared/Result";
import type { AlertStatus, AuditRequest, DeliveryClientDetail } from "../../domain/entrega/entities";
import type { AppError } from "../caja-ventas/dtos";
import type { EntregaSnapshot } from "./dtos";

export type CreateAuditRequestInput = {
  readonly clientId: string;
  readonly requestedBy: string;
  readonly promptPayload: string;
  readonly targetBot: string;
};

export interface EntregaRepository {
  load(): Promise<Result<EntregaSnapshot, AppError>>;
  loadClientDetail(clientId: string): Promise<Result<DeliveryClientDetail, AppError>>;
  updateAlertStatus(id: string, status: AlertStatus): Promise<Result<AlertStatus, AppError>>;
  createAuditRequest(input: CreateAuditRequestInput): Promise<Result<AuditRequest, AppError>>;
}
