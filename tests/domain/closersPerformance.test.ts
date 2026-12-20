import { describe, expect, it } from "vitest";
import {
  computeCloseRatePct,
  ensureClosersPerformanceGrid,
  funnelBreakdown,
  generalCloserCards,
  groupedByCloser,
  type CloserPerformanceRow,
} from "../../src/domain/caja-ventas/closersPerformance";
import { formatPercent } from "../../src/domain/caja-ventas/formatters";
import { selectEurOnly } from "../../src/domain/caja-ventas/currency";

function row(
  closerCode: CloserPerformanceRow["closerCode"],
  funnel: CloserPerformanceRow["funnel"],
  llamadasCount: number,
  cierresCount: number,
  facturadoEur = 0,
  recolectado = 0,
): CloserPerformanceRow {
  return {
    closerCode,
    closerName: closerCode,
    funnel,
    llamadasCount,
    cierresCount,
    closeRatePct: null,
    facturadoEur,
    recolectadoDeLoFacturadoEur: recolectado,
  };
}

describe("eficacia de closers", () => {
  it("calcula el % de cierre y devuelve null con 0 llamadas", () => {
    expect(computeCloseRatePct(4, 1)).toBe(25);
    expect(computeCloseRatePct(9, 4)).toBe(44.44);
    expect(computeCloseRatePct(0, 0)).toBeNull();
    expect(computeCloseRatePct(0, 2)).toBeNull();
    expect(formatPercent(computeCloseRatePct(0, 0), 2)).toBe("—");
  });

  it("agrupa la parte general de Andrea, Rubén Chumillas y Alex", () => {
    const cards = generalCloserCards([
      row("alex", "all", 14, 5, 23000, 14234.37),
      row("andrea", "all", 4, 1, 4000, 0),
      row("ruben", "all", 9, 4, 16000, 14000),
      row("andrea", "social", 4, 1, 4000, 0),
    ]);
    expect(cards.map((card) => card.closerName)).toEqual(["Andrea", "Rubén Chumillas", "Alex"]);
    expect(cards[0]?.llamadasCount).toBe(4);
    expect(cards[0]?.closeRatePct).toBe(25);
    expect(cards[1]?.cierresCount).toBe(4);
    expect(cards[2]?.facturadoEur).toBe(23000);
    expect(selectEurOnly(cards[2]?.recolectadoDeLoFacturadoEur, "USD", 1.08)).toBeCloseTo(15373.1196, 3);
  });

  it("completa la rejilla y desglosa por embudo", () => {
    const grid = ensureClosersPerformanceGrid([
      row("andrea", "all", 4, 1),
      row("andrea", "social", 4, 1),
      row("ruben", "vsl", 1, 1),
    ]);
    expect(grid).toHaveLength(15);
    const andreaVsl = grid.find((item) => item.closerCode === "andrea" && item.funnel === "vsl");
    expect(andreaVsl?.llamadasCount).toBe(0);
    expect(andreaVsl?.closeRatePct).toBeNull();

    const social = funnelBreakdown(grid, "social");
    expect(social).toHaveLength(1);
    expect(social[0]?.rows.map((item) => item.closerCode)).toEqual(["andrea", "ruben", "alex"]);
    expect(social[0]?.rows[0]?.closeRatePct).toBe(25);

    const grouped = groupedByCloser(grid, "all");
    expect(grouped).toHaveLength(3);
    expect(grouped[0]?.rows.map((item) => item.funnel)).toEqual(["vsl", "social", "webinar", "backend"]);
  });
});
