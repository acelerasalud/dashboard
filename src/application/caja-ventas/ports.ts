import type { Result } from "../../domain/shared/Result";
import type { AppError, CajaVentasSnapshot } from "./dtos";
import type { ReportingMonth } from "../../domain/caja-ventas/entities";
import type { DateRange } from "../../domain/caja-ventas/dateRange";

export interface CajaVentasRepository {
  listMonths(): Promise<Result<readonly ReportingMonth[], AppError>>;
  loadMonth(monthKey: string): Promise<Result<CajaVentasSnapshot, AppError>>;
  loadRange(range: DateRange): Promise<Result<CajaVentasSnapshot, AppError>>;
}
