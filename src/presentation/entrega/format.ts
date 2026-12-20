import { formatNumberEs } from "../../domain/caja-ventas/formatters";
import type { MetricBenchmark } from "../../domain/entrega/entities";

export function formatDateTimeEs(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatIsoDayEs(value: string | null | undefined): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function formatMetricValue(value: number | null | undefined, benchmark: MetricBenchmark | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  if (!benchmark) {
    return formatNumberEs(value, Number.isInteger(value) ? 0 : 2);
  }
  if (benchmark.unit === "€") {
    return `${formatNumberEs(value, 2)} €`;
  }
  if (benchmark.unit === "%") {
    return `${formatNumberEs(value, 2)} %`;
  }
  return `${formatNumberEs(value, Number.isInteger(value) ? 0 : 2)} ${benchmark.unit}`.trim();
}

export function formatPct(value: number): string {
  return `${formatNumberEs(value, 1)} %`;
}
