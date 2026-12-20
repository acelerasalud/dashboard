import {
  SEMAPHORE_COLORS,
  type MetricBenchmark,
  type SemaphoreColor,
  type WeeklyMetricStatuses,
  type WeeklyMetricValues,
} from "./entities";

export const SEMAPHORE_LEGEND: readonly { color: SemaphoreColor; label: string; hint: string }[] = [
  { color: "blue", label: "Azul", hint: "Por encima de rangos de forma positiva" },
  { color: "green", label: "Verde", hint: "Dentro de rangos" },
  { color: "yellow", label: "Amarillo", hint: "Dentro de rangos, franja inferior" },
  { color: "red", label: "Rojo", hint: "Fuera de rangos" },
];

export function isSemaphoreColor(value: unknown): value is SemaphoreColor {
  return typeof value === "string" && (SEMAPHORE_COLORS as readonly string[]).includes(value);
}

export function classifyMetricValue(value: number | null | undefined, benchmark: MetricBenchmark): SemaphoreColor | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  const { direction, blueLimit, greenLimit, yellowLimit, redLimit } = benchmark;
  if (blueLimit === null || greenLimit === null || yellowLimit === null || redLimit === null) {
    return null;
  }

  if (direction === "higher_is_better") {
    if (value > blueLimit) return "blue";
    if (value >= greenLimit) return "green";
    if (value >= yellowLimit) return "yellow";
    return "red";
  }

  if (value < blueLimit) return "blue";
  if (value <= greenLimit) return "green";
  if (value <= yellowLimit) return "yellow";
  if (value <= redLimit) return "yellow";
  return "red";
}

export function resolveMetricStatus(
  metricKey: string,
  metrics: WeeklyMetricValues,
  statuses: WeeklyMetricStatuses,
  benchmarks: readonly MetricBenchmark[],
): SemaphoreColor | null {
  const stored = statuses[metricKey];
  if (isSemaphoreColor(stored)) {
    return stored;
  }
  const benchmark = benchmarks.find((item) => item.metricKey === metricKey);
  if (!benchmark) {
    return stored ?? null;
  }
  return classifyMetricValue(metrics[metricKey] ?? null, benchmark);
}

export function semaphoreLabel(color: SemaphoreColor | null): string {
  if (!color) return "Sin dato";
  return SEMAPHORE_LEGEND.find((item) => item.color === color)?.label ?? color;
}
