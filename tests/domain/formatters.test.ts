import { describe, expect, it } from "vitest";
import { formatEur, formatEur2, formatNumberEs, formatPercent, formatRelativePct, formatRoas, formatUsd } from "../../src/domain/caja-ventas/formatters";

describe("formatters españoles", () => {
  it("agrupa miles con punto y decimales con coma", () => {
    expect(formatNumberEs(1234.5, 2)).toBe("1.234,50");
    expect(formatNumberEs(86805.86, 0)).toBe("86.806");
  });

  it("formatea EUR y USD", () => {
    expect(formatEur(4000)).toBe("4.000 €");
    expect(formatEur2(3811.37)).toBe("3.811,37 €");
    expect(formatUsd(86806)).toBe("86.806 USD");
    expect(formatPercent(86.8, 1)).toBe("86,8 %");
    expect(formatRelativePct(1.63)).toBe("1,63%");
    expect(formatRoas(3.07)).toBe("3,07x");
  });

  it("devuelve raya cuando no hay valor", () => {
    expect(formatEur(null)).toBe("—");
    expect(formatUsd(undefined)).toBe("—");
  });
});
