import { describe, expect, it } from "vitest";
import {
  DEFAULT_CURRENCY,
  FALLBACK_FX_EUR_USD,
  convertEurToUsd,
  convertUsdToEur,
  parseCurrency,
  resolveFxEurUsd,
  selectAmount,
  selectEurOnly,
  selectUsdOnly,
} from "../../src/domain/caja-ventas/currency";
import { formatMoney, formatRoas } from "../../src/domain/caja-ventas/formatters";
import { computeCashCollectedRoas, computeRoasFacturado } from "../../src/domain/caja-ventas/rules";

describe("selector y conversión de divisa", () => {
  it("usa EUR por defecto y rechaza valores desconocidos", () => {
    expect(DEFAULT_CURRENCY).toBe("EUR");
    expect(parseCurrency(null)).toBe("EUR");
    expect(parseCurrency("GBP")).toBe("EUR");
    expect(parseCurrency("USD")).toBe("USD");
  });

  it("elige el campo nativo de la divisa pedida", () => {
    expect(selectAmount({ eur: 8000, usd: 8640 }, "EUR", 1.08)).toBe(8000);
    expect(selectAmount({ eur: 8000, usd: 8640 }, "USD", 1.08)).toBe(8640);
  });

  it("convierte importes que solo existen en una divisa", () => {
    expect(selectEurOnly(1306.99, "USD", 1.08)).toBeCloseTo(1411.5492, 4);
    expect(selectUsdOnly(100000, "EUR", 1.08)).toBeCloseTo(92592.5926, 4);
    expect(convertEurToUsd(100, 1.08)).toBeCloseTo(108, 6);
    expect(convertUsdToEur(108, 1.08)).toBeCloseTo(100, 6);
  });

  it("cae a la tasa de dominio si el periodo no trae FX válida", () => {
    expect(resolveFxEurUsd(null)).toBe(FALLBACK_FX_EUR_USD);
    expect(resolveFxEurUsd(0)).toBe(FALLBACK_FX_EUR_USD);
    expect(selectEurOnly(100, "USD", null)).toBeCloseTo(108, 6);
  });

  it("formatea en la divisa elegida y no altera los ROAS", () => {
    expect(formatMoney(4000, "EUR")).toBe("4.000 €");
    expect(formatMoney(4320, "USD")).toBe("4.320 USD");
    expect(formatRoas(computeRoasFacturado(8000, 1306.99))).toBe("6,12x");
    expect(formatRoas(computeCashCollectedRoas(12273, 3522.57))).toBe("3,48x");
    expect(formatRoas(computeRoasFacturado(14920, 0))).toBe("—");
  });
});
