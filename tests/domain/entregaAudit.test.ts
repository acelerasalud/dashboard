import { describe, expect, it } from "vitest";
import {
  ENTREGO_BOT,
  buildEntregoAuditPayload,
  buildEntregoCopyPrompt,
  serializeEntregoAuditPayload,
} from "../../src/domain/entrega/audit";
import type { DeliveryClient } from "../../src/domain/entrega/entities";

const client: DeliveryClient = {
  id: "5a12b5f9-7bc7-4956-a01b-0e7aeb313a64",
  clientName: "Sandra Sempere",
  mentorCode: "ferran",
  mentorName: "Ferran",
  program: "Escala",
  slackChannelId: "C0AQ2V84A4B",
  slackChannelName: "sandra sempere",
  slackChannelUrl: "https://laacceleradoranutris.slack.com/archives/C0AQ2V84A4B",
  driveSheetId: "sheet",
  driveSheetUrl: "https://docs.google.com/spreadsheets/d/sheet/edit",
  hasLaunched: true,
  deliveryStatus: "estancado",
  lastActivityAt: "2026-12-17T08:00:00Z",
  salesReportedCount: 0,
  salesSources: [],
  statusSummary: "Lanzado · > 2 semanas sin vender.",
  weeksWithMetricsCount: 15,
  latestWeekStart: "2026-12-07",
  openAlertsCount: 1,
  criticalAlertsCount: 1,
  lastDecisionDate: "2026-12-17",
  lastDecisionTitle: "Revisión",
  lastDecisionSummary: "Seguimiento",
};

describe("payload de auditoría a ENTREGO", () => {
  it("construye un contexto estructurado con target ENTREGO", () => {
    const payload = buildEntregoAuditPayload({
      client,
      latestWeek: {
        id: "w1",
        clientId: client.id,
        weekStart: "2026-12-07",
        weekLabel: "Dic S2",
        metrics: { tasa_cierre: 0 },
        statuses: { tasa_cierre: "red" },
        notes: null,
        ticketEur: 500,
        ticketIsDefault: true,
      },
      decisions: [
        {
          id: "d1",
          clientId: client.id,
          mentorCode: "ferran",
          decisionDate: "2026-12-17",
          title: "Revisión de financiación",
          summary: "Stripe y setter IA",
          slackPermalink: null,
        },
      ],
      alerts: [
        {
          id: "a1",
          clientId: client.id,
          clientName: client.clientName,
          program: client.program,
          deliveryStatus: client.deliveryStatus,
          mentorCode: "ferran",
          mentorName: "Ferran",
          severity: "critica",
          title: "Desánimo en Escala",
          description: "0 ventas",
          slackPermalink: null,
          detectedAt: "2026-12-20T17:43:00Z",
          status: "abierta",
        },
      ],
      requestedBy: "ceo@evo.test",
    });

    expect(payload.target_bot).toBe(ENTREGO_BOT);
    expect(payload.client.name).toBe("Sandra Sempere");
    expect(payload.client.mentor_name).toBe("Ferran");
    expect(payload.latest_week?.statuses.tasa_cierre).toBe("red");
    expect(payload.open_alerts).toHaveLength(1);
    expect(serializeEntregoAuditPayload(payload)).toContain('"target_bot": "ENTREGO"');
    expect(buildEntregoCopyPrompt(payload)).toContain("@ENTREGO");
    expect(buildEntregoCopyPrompt(payload)).toContain("Sandra Sempere");
  });
});
