import { describe, expect, it } from "vitest";
import { loadCajaVentasMonth, loadCajaVentasRange, resolveDefaultMonth } from "../../src/application/caja-ventas/loadCajaVentas";
import type { CajaVentasRepository } from "../../src/application/caja-ventas/ports";
import type { CajaVentasSnapshot } from "../../src/application/caja-ventas/dtos";
import { err, ok } from "../../src/domain/shared/Result";
import type { ReportingMonth } from "../../src/domain/caja-ventas/entities";

const november: ReportingMonth = {
  monthKey: "2026-11",
  label: "Noviembre 2026",
  shortLabel: "nov",
  allLabel: "Todo el mes (1–30 nov)",
  cutoffLabel: null,
  goalUsd: 100000,
  weeklyGoalUsd: 25000,
  fxEurUsd: 1.08,
  daysRemaining: 0,
  excelFileId: "x",
  excelTabName: "NOV",
  verificationSummary: null,
  limitationSummary: null,
};

const december: ReportingMonth = { ...november, monthKey: "2026-12", label: "Diciembre 2026", shortLabel: "dic" };

function fakeRepo(overrides: Partial<CajaVentasRepository> = {}): CajaVentasRepository {
  return {
    async listMonths() {
      return ok([november, december]);
    },
    async loadMonth(monthKey) {
      if (monthKey !== "2026-12") {
        return err({ code: "not_found", message: "mes ausente" });
      }
      return ok({ month: december } as CajaVentasSnapshot);
    },
    async loadRange(range) {
      if (range.start === "2026-12-01" && range.end === "2026-12-20") {
        return ok({ month: december, range } as CajaVentasSnapshot);
      }
      return err({ code: "not_found", message: "rango ausente" });
    },
    ...overrides,
  };
}

describe("casos de uso de caja y ventas", () => {
  it("elige el mes más reciente", async () => {
    const result = await resolveDefaultMonth(fakeRepo());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.monthKey).toBe("2026-12");
    }
  });

  it("rechaza claves de mes inválidas", async () => {
    const result = await loadCajaVentasMonth(fakeRepo(), "diciembre");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("mapping");
    }
  });

  it("rechaza rangos de fechas inválidos", async () => {
    const result = await loadCajaVentasRange(fakeRepo(), { start: "2026-12-20", end: "2026-12-01" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("mapping");
    }
  });

  it("carga un rango libre válido", async () => {
    const result = await loadCajaVentasRange(fakeRepo(), { start: "2026-12-01", end: "2026-12-20" });
    expect(result.ok).toBe(true);
  });

  it("propaga errores del repositorio", async () => {
    const result = await resolveDefaultMonth(
      fakeRepo({
        async listMonths() {
          return err({ code: "network", message: "timeout" });
        },
      }),
    );
    expect(result.ok).toBe(false);
  });
});
