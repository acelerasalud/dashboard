import { isValidDateRange, type DateRange } from "../../domain/caja-ventas/dateRange";
import { pickLatestMonthKey } from "../../domain/caja-ventas/rules";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { AppError, CajaVentasSnapshot } from "./dtos";
import type { CajaVentasRepository } from "./ports";
import type { ReportingMonth } from "../../domain/caja-ventas/entities";

export async function listReportingMonths(
  repository: CajaVentasRepository,
): Promise<Result<readonly ReportingMonth[], AppError>> {
  return repository.listMonths();
}

export async function resolveDefaultMonth(
  repository: CajaVentasRepository,
): Promise<Result<ReportingMonth, AppError>> {
  const months = await repository.listMonths();
  if (!months.ok) {
    return months;
  }
  const latest = pickLatestMonthKey(months.value.map((month) => month.monthKey));
  const selected = months.value.find((month) => month.monthKey === latest);
  if (!selected) {
    return err({ code: "not_found", message: "No hay meses de reporting en Supabase." });
  }
  return ok(selected);
}

export async function loadCajaVentasMonth(
  repository: CajaVentasRepository,
  monthKey: string,
): Promise<Result<CajaVentasSnapshot, AppError>> {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    return err({ code: "mapping", message: `Clave de mes inválida: ${monthKey}` });
  }
  return repository.loadMonth(monthKey);
}

export async function loadCajaVentasRange(
  repository: CajaVentasRepository,
  range: DateRange,
): Promise<Result<CajaVentasSnapshot, AppError>> {
  if (!isValidDateRange(range.start, range.end)) {
    return err({
      code: "mapping",
      message: `Rango de fechas inválido: ${range.start} – ${range.end}`,
    });
  }
  return repository.loadRange(range);
}
