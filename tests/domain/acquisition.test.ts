import { describe, expect, it } from "vitest";
import {
  TICKET_EUR,
  computeCac,
  computeCostePorLlamada,
  computeRelativoSobreTicket,
  resolveAcquisitionMetrics,
} from "../../src/domain/caja-ventas/acquisition";
import { convertEurToUsd, selectEurOnly } from "../../src/domain/caja-ventas/currency";
import { formatMoney, formatRelativePct } from "../../src/domain/caja-ventas/formatters";
import { acquisitionKpiLabels, ACQUISITION_KPI_ORDER } from "../../src/domain/caja-ventas/kpis";

describe("coste por llamada, CAC y relativos sobre 4.000 €", () => {
  it("calcula coste por llamada y CAC con redondeo a céntimos", () => {
    expect(TICKET_EUR).toBe(4000);
    expect(computeCostePorLlamada(1306.99, 20)).toBe(65.35);
    expect(computeCac(1306.99, 4)).toBe(326.75);
    expect(computeRelativoSobreTicket(65.35)).toBe(1.63);
    expect(computeRelativoSobreTicket(326.75)).toBe(8.17);
  });

  it("devuelve raya cuando hay 0 llamadas, 0 cierres o 0 inversión", () => {
    expect(computeCostePorLlamada(1000, 0)).toBeNull();
    expect(computeCostePorLlamada(0, 12)).toBeNull();
    expect(computeCac(1000, 0)).toBeNull();
    expect(computeCac(0, 3)).toBeNull();
    expect(computeRelativoSobreTicket(null)).toBeNull();
    const emptyCalls = resolveAcquisitionMetrics({
      llamadasCount: 0,
      cierresCount: 2,
      dineroInvertidoEur: 800,
    });
    expect(emptyCalls.costePorLlamadaEur).toBeNull();
    expect(emptyCalls.costePorLlamadaRelativoPct).toBeNull();
    expect(emptyCalls.cacEur).toBe(400);
    const emptySpend = resolveAcquisitionMetrics({
      llamadasCount: 10,
      cierresCount: 2,
      dineroInvertidoEur: 0,
    });
    expect(emptySpend.costePorLlamadaEur).toBeNull();
    expect(emptySpend.cacEur).toBeNull();
    expect(emptySpend.cacRelativoPct).toBeNull();
  });

  it("formatea relativos como X,XX% y convierte importes EUR/USD", () => {
    expect(formatRelativePct(1.63)).toBe("1,63%");
    expect(formatRelativePct(null)).toBe("—");
    expect(formatMoney(65.35, "EUR", 2)).toBe("65,35 €");
    expect(selectEurOnly(65.35, "USD", 1.08)).toBeCloseTo(70.578, 3);
    expect(formatMoney(convertEurToUsd(400, 1.08), "USD", 2)).toBe("432,00 USD");
    expect(formatRelativePct(8.17)).toBe("8,17%");
  });

  it("fija el orden de las cinco tarjetas de adquisición", () => {
    expect([...ACQUISITION_KPI_ORDER]).toEqual([
      "llamadas",
      "coste_por_llamada",
      "coste_por_llamada_relativo",
      "cac",
      "cac_relativo",
    ]);
    expect(acquisitionKpiLabels()).toEqual([
      "Llamadas",
      "Coste por llamada",
      "Coste / llamada relativo",
      "CAC",
      "CAC relativo",
    ]);
  });
});
