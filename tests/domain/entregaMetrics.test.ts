import { describe, expect, it } from "vitest";
import type { DeliveryAlert, DeliveryClient, DeliveryMentorSummary } from "../../src/domain/entrega/entities";
import { computeDeliverySummary, computeMentorSummaries, roundPct1 } from "../../src/domain/entrega/metrics";

function client(overrides: Partial<DeliveryClient> & Pick<DeliveryClient, "id" | "deliveryStatus" | "hasLaunched">): DeliveryClient {
  return {
    clientName: overrides.clientName ?? overrides.id,
    mentorCode: overrides.mentorCode ?? "alicia",
    mentorName: overrides.mentorName ?? "Alicia",
    program: overrides.program ?? "Acelera",
    slackChannelId: null,
    slackChannelName: null,
    slackChannelUrl: null,
    driveSheetId: overrides.driveSheetId ?? null,
    driveSheetUrl: null,
    lastActivityAt: null,
    salesReportedCount: overrides.salesReportedCount ?? 0,
    salesSources: [],
    statusSummary: null,
    weeksWithMetricsCount: 0,
    latestWeekStart: null,
    openAlertsCount: 0,
    criticalAlertsCount: 0,
    lastDecisionDate: null,
    lastDecisionTitle: null,
    lastDecisionSummary: null,
    ...overrides,
  };
}

function alert(overrides: Partial<DeliveryAlert> & Pick<DeliveryAlert, "id" | "status" | "severity">): DeliveryAlert {
  return {
    clientId: "c1",
    clientName: "Ana",
    program: "Acelera",
    deliveryStatus: "estancado",
    mentorCode: "alicia",
    mentorName: "Alicia",
    title: "Alerta",
    description: "Detalle",
    slackPermalink: null,
    detectedAt: "2026-12-20T17:43:00Z",
    ...overrides,
  };
}

const mentors: DeliveryMentorSummary[] = [
  {
    mentorCode: "alicia",
    mentorName: "Alicia",
    slackUserId: null,
    isActive: true,
    sortOrder: 1,
    totalActiveClients: 0,
    sinLanzarCount: 0,
    enMercadoCount: 0,
    vendiendoCount: 0,
    vendiendoPctMercado: 0,
    estancadoCount: 0,
    estancadoPctMercado: 0,
    inactivoCount: 0,
    inactivoPctMercado: 0,
    totalSalesReported: 0,
    openAlertsCount: 0,
    criticalAlertsCount: 0,
  },
  {
    mentorCode: "ferran",
    mentorName: "Ferran",
    slackUserId: null,
    isActive: true,
    sortOrder: 3,
    totalActiveClients: 0,
    sinLanzarCount: 0,
    enMercadoCount: 0,
    vendiendoCount: 0,
    vendiendoPctMercado: 0,
    estancadoCount: 0,
    estancadoPctMercado: 0,
    inactivoCount: 0,
    inactivoPctMercado: 0,
    totalSalesReported: 0,
    openAlertsCount: 0,
    criticalAlertsCount: 0,
  },
];

describe("métricas de control de entrega", () => {
  it("redondea porcentajes a un decimal", () => {
    expect(roundPct1(35, 107)).toBe(32.7);
    expect(roundPct1(26, 72)).toBe(36.1);
    expect(roundPct1(1, 0)).toBe(0);
  });

  it("deja sin lanzar fuera del cómputo de mercado", () => {
    const summary = computeDeliverySummary(
      [
        client({ id: "1", hasLaunched: false, deliveryStatus: "sin_lanzar" }),
        client({ id: "2", hasLaunched: false, deliveryStatus: "sin_lanzar" }),
        client({ id: "3", hasLaunched: true, deliveryStatus: "vendiendo", salesReportedCount: 2, driveSheetId: "sheet" }),
        client({ id: "4", hasLaunched: true, deliveryStatus: "estancado", program: "Escala" }),
        client({ id: "5", hasLaunched: true, deliveryStatus: "inactivo" }),
      ],
      [
        alert({ id: "a1", status: "abierta", severity: "critica" }),
        alert({ id: "a2", status: "en_curso", severity: "alta" }),
        alert({ id: "a3", status: "resuelta", severity: "critica" }),
      ],
    );

    expect(summary.totalActiveClients).toBe(5);
    expect(summary.sinLanzarCount).toBe(2);
    expect(summary.sinLanzarPctTotal).toBe(40);
    expect(summary.enMercadoCount).toBe(3);
    expect(summary.vendiendoCount).toBe(1);
    expect(summary.vendiendoPctMercado).toBe(33.3);
    expect(summary.estancadoCount).toBe(1);
    expect(summary.inactivoCount).toBe(1);
    expect(summary.openAlertsCount).toBe(2);
    expect(summary.criticalAlertsCount).toBe(1);
    expect(summary.escalaCount).toBe(1);
    expect(summary.clientsWithSheetCount).toBe(1);
    expect(summary.totalSalesReported).toBe(2);
  });

  it("recalcula el desglose por mentor activo", () => {
    const summaries = computeMentorSummaries(
      mentors,
      [
        client({ id: "1", mentorCode: "alicia", hasLaunched: false, deliveryStatus: "sin_lanzar" }),
        client({ id: "2", mentorCode: "alicia", hasLaunched: true, deliveryStatus: "vendiendo", salesReportedCount: 1 }),
        client({ id: "3", mentorCode: "ferran", mentorName: "Ferran", hasLaunched: true, deliveryStatus: "estancado" }),
      ],
      [alert({ id: "a1", mentorCode: "ferran", status: "abierta", severity: "critica" })],
    );

    expect(summaries).toHaveLength(2);
    expect(summaries[0]?.mentorCode).toBe("alicia");
    expect(summaries[0]?.sinLanzarCount).toBe(1);
    expect(summaries[0]?.vendiendoPctMercado).toBe(100);
    expect(summaries[1]?.openAlertsCount).toBe(1);
    expect(summaries[1]?.criticalAlertsCount).toBe(1);
  });
});
