import { describe, expect, it } from "vitest";
import type { MetricBenchmark } from "../../src/domain/entrega/entities";
import { classifyMetricValue, resolveMetricStatus } from "../../src/domain/entrega/semaphore";

const coste: MetricBenchmark = {
  metricKey: "coste_seguidor",
  metricLabel: "Coste por seguidor",
  unit: "€",
  direction: "lower_is_better",
  redLimit: 0.9,
  yellowLimit: 0.9,
  greenLimit: 0.6,
  blueLimit: 0.3,
  sortOrder: 1,
  notes: null,
};

const visita: MetricBenchmark = {
  metricKey: "pct_visita_seguidor",
  metricLabel: "% Visitante a seguidor",
  unit: "%",
  direction: "higher_is_better",
  redLimit: 15,
  yellowLimit: 15,
  greenLimit: 25,
  blueLimit: 35,
  sortOrder: 2,
  notes: null,
};

const cpll: MetricBenchmark = {
  metricKey: "cpll_relativo",
  metricLabel: "CPLL relativo",
  unit: "%",
  direction: "lower_is_better",
  redLimit: 6.1,
  yellowLimit: 6,
  greenLimit: 4,
  blueLimit: 3,
  sortOrder: 6,
  notes: null,
};

describe("semáforo de 4 colores", () => {
  it("clasifica métricas donde menos es mejor", () => {
    expect(classifyMetricValue(0.29, coste)).toBe("blue");
    expect(classifyMetricValue(0.3, coste)).toBe("green");
    expect(classifyMetricValue(0.6, coste)).toBe("green");
    expect(classifyMetricValue(0.61, coste)).toBe("yellow");
    expect(classifyMetricValue(0.9, coste)).toBe("yellow");
    expect(classifyMetricValue(0.91, coste)).toBe("red");
  });

  it("clasifica métricas donde más es mejor", () => {
    expect(classifyMetricValue(35.1, visita)).toBe("blue");
    expect(classifyMetricValue(35, visita)).toBe("green");
    expect(classifyMetricValue(25, visita)).toBe("green");
    expect(classifyMetricValue(24.9, visita)).toBe("yellow");
    expect(classifyMetricValue(15, visita)).toBe("yellow");
    expect(classifyMetricValue(14.9, visita)).toBe("red");
  });

  it("respeta el hueco de CPLL entre 6,0 y 6,1", () => {
    expect(classifyMetricValue(2.9, cpll)).toBe("blue");
    expect(classifyMetricValue(4, cpll)).toBe("green");
    expect(classifyMetricValue(6, cpll)).toBe("yellow");
    expect(classifyMetricValue(6.05, cpll)).toBe("yellow");
    expect(classifyMetricValue(6.11, cpll)).toBe("red");
  });

  it("prioriza el semáforo persistido y no inventa color sin dato", () => {
    expect(classifyMetricValue(null, coste)).toBeNull();
    expect(
      resolveMetricStatus("coste_seguidor", { coste_seguidor: 1.2 }, { coste_seguidor: "green" }, [coste]),
    ).toBe("green");
    expect(resolveMetricStatus("coste_seguidor", { coste_seguidor: 1.2 }, { coste_seguidor: null }, [coste])).toBe("red");
  });
});
