import type { Result } from "../../domain/shared/Result";
import type { AppError, CajaVentasSnapshot } from "./dtos";
import type { ReportingMonth } from "../../domain/caja-ventas/entities";

export interface CajaVentasRepository {
  listMonths(): Promise<Result<readonly ReportingMonth[], AppError>>;
  loadMonth(monthKey: string): Promise<Result<CajaVentasSnapshot, AppError>>;
}
