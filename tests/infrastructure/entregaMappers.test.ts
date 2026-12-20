import { describe, expect, it } from "vitest";
import { mapClientMonthlyMetrics, mapClientWeeklyMetrics } from "../../src/infrastructure/supabase/entregaMappers";

describe("mappers de métricas de control de entrega", () => {
  it("mapea la vista mensual con ofertas aceptadas nulas, CPLL, CAC y ticket por defecto", () => {
    const mapped = mapClientMonthlyMetrics({
      client_id: "9b5024fb-159f-4579-ad0e-25722eaef71b",
      month_key: "2026-12",
      month_start: "2026-12-01",
      weeks_count: 3,
      ticket_eur: "500.00",
      ticket_is_default: true,
      inversion_eur: "210.82",
      nuevos_seguidores: 396,
      coste_seguidor: "0.53",
      visitas_perfil: 2169,
      coste_visitante: "0.10",
      pct_visita_seguidor: "18.26",
      ofertas_llamada: 21,
      tasa_oferta: "5.30",
      ofertas_aceptadas: null,
      tasa_aceptacion: "14.29",
      llamadas: 3,
      coste_llamada: "70.27",
      cpll_relativo: "14.05",
      ventas: 3,
      tasa_cierre: "100.00",
      cac_relativo: "14.05",
      statuses: {
        coste_seguidor: "green",
        pct_visita_seguidor: "yellow",
        tasa_oferta: "yellow",
        tasa_aceptacion: "red",
        tasa_cierre: "blue",
        cpll_relativo: "red",
        cac_relativo: "green",
      },
    });

    expect(mapped.ok).toBe(true);
    if (!mapped.ok) return;
    expect(mapped.value.monthKey).toBe("2026-12");
    expect(mapped.value.weeksCount).toBe(3);
    expect(mapped.value.ticketEur).toBe(500);
    expect(mapped.value.ticketIsDefault).toBe(true);
    expect(mapped.value.metrics.ofertas_aceptadas).toBeNull();
    expect(mapped.value.metrics.cpll_relativo).toBe(14.05);
    expect(mapped.value.metrics.cac_relativo).toBe(14.05);
    expect(mapped.value.statuses.cpll_relativo).toBe("red");
    expect(mapped.value.statuses.cac_relativo).toBe("green");
  });

  it("mapea la semana con ticket real y ofertas aceptadas informadas", () => {
    const mapped = mapClientWeeklyMetrics({
      id: "w1",
      client_id: "c1",
      week_start: "2026-01-12",
      week_label: "Ene S2 (2026-01-12)",
      metrics: {
        inversion_eur: 55.91,
        nuevos_seguidores: 84,
        ofertas_aceptadas: 2,
        cpll_relativo: 8.84,
        cac_relativo: 26.53,
        ticket_eur: 297,
        ticket_is_default: false,
      },
      statuses: {
        cpll_relativo: "red",
        cac_relativo: "red",
      },
      notes: null,
    });

    expect(mapped.ok).toBe(true);
    if (!mapped.ok) return;
    expect(mapped.value.ticketEur).toBe(297);
    expect(mapped.value.ticketIsDefault).toBe(false);
    expect(mapped.value.metrics.ofertas_aceptadas).toBe(2);
    expect(mapped.value.metrics.cpll_relativo).toBe(8.84);
    expect(mapped.value.metrics.cac_relativo).toBe(26.53);
    expect(mapped.value.metrics.ticket_is_default).toBeUndefined();
  });
});
