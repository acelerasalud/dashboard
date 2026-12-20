import { describe, expect, it } from "vitest";
import {
  RASTREO_METRICAS_BOT,
  buildMetricsTrackingPayload,
  canRequestMetricsTracking,
  latestMetricsTrackingRequest,
  metricsTrackingButtonState,
  needsMetricsTracking,
  serializeMetricsTrackingPayload,
} from "../../src/domain/entrega/audit";
import type { AuditRequest, DeliveryClient } from "../../src/domain/entrega/entities";

const client: DeliveryClient = {
  id: "5a12b5f9-7bc7-4956-a01b-0e7aeb313a64",
  clientName: "Sandra Sempere",
  mentorCode: "ferran",
  mentorName: "Ferran",
  program: "Escala",
  slackChannelId: "C0AQ2V84A4B",
  slackChannelName: "sandra sempere",
  slackChannelUrl: "https://laacceleradoranutris.slack.com/archives/C0AQ2V84A4B",
  driveSheetId: null,
  driveSheetUrl: null,
  hasLaunched: true,
  deliveryStatus: "estancado",
  lastActivityAt: "2026-12-17T08:00:00Z",
  salesReportedCount: 0,
  salesSources: [],
  statusSummary: "Lanzado · > 2 semanas sin vender.",
  weeksWithMetricsCount: 0,
  latestWeekStart: null,
  openAlertsCount: 0,
  criticalAlertsCount: 0,
  lastDecisionDate: null,
  lastDecisionTitle: null,
  lastDecisionSummary: null,
};

function trackingRequest(overrides: Partial<AuditRequest> & Pick<AuditRequest, "id" | "status" | "requestedAt">): AuditRequest {
  return {
    clientId: client.id,
    requestedBy: "ceo@evo.test",
    targetBot: RASTREO_METRICAS_BOT,
    promptPayload: "[RASTREO_METRICAS]",
    ...overrides,
  };
}

describe("rastreo de métricas", () => {
  it("construye un payload estructurado para buscar el Drive en Slack", () => {
    const payload = buildMetricsTrackingPayload({
      client,
      requestedBy: "ceo@evo.test",
    });
    const serialized = serializeMetricsTrackingPayload(payload);

    expect(payload.marker).toBe("[RASTREO_METRICAS]");
    expect(payload.target_bot).toBe(RASTREO_METRICAS_BOT);
    expect(payload.client_name).toBe("Sandra Sempere");
    expect(payload.mentor_name).toBe("Ferran");
    expect(payload.slack_channel_id).toBe("C0AQ2V84A4B");
    expect(payload.slack_channel_name).toBe("sandra sempere");
    expect(payload.slack_channel_url).toBe("https://laacceleradoranutris.slack.com/archives/C0AQ2V84A4B");
    expect(payload.default_ticket_eur).toBe(500);
    expect(serialized).toContain("[RASTREO_METRICAS]");
    expect(serialized).toContain("Sandra Sempere");
    expect(serialized).toContain("slack_channel_id: C0AQ2V84A4B");
    expect(serialized).toContain("500 €");
  });

  it("muestra el botón si no hay métricas o no hay drive_sheet_id", () => {
    expect(needsMetricsTracking({ driveSheetId: null, weeksCount: 0, monthsCount: 0 })).toBe(true);
    expect(needsMetricsTracking({ driveSheetId: "sheet", weeksCount: 0, monthsCount: 0 })).toBe(true);
    expect(needsMetricsTracking({ driveSheetId: null, weeksCount: 4, monthsCount: 2 })).toBe(true);
    expect(needsMetricsTracking({ driveSheetId: "sheet", weeksCount: 4, monthsCount: 2 })).toBe(false);
  });

  it("desactiva el botón si el último rastreo sigue pendiente o enviado", () => {
    expect(
      metricsTrackingButtonState({
        driveSheetId: null,
        weeksCount: 0,
        monthsCount: 0,
        latestStatus: null,
      }),
    ).toEqual({ visible: true, enabled: true, latestStatus: null });

    expect(
      metricsTrackingButtonState({
        driveSheetId: null,
        weeksCount: 0,
        monthsCount: 0,
        latestStatus: "pendiente",
      }).enabled,
    ).toBe(false);

    expect(
      metricsTrackingButtonState({
        driveSheetId: null,
        weeksCount: 0,
        monthsCount: 0,
        latestStatus: "enviada",
      }).enabled,
    ).toBe(false);

    expect(canRequestMetricsTracking({ status: "completada" })).toBe(true);
    expect(
      metricsTrackingButtonState({
        driveSheetId: "sheet",
        weeksCount: 3,
        monthsCount: 1,
        latestStatus: "completada",
      }),
    ).toEqual({ visible: false, enabled: false, latestStatus: "completada" });
  });

  it("elige la última solicitud de rastreo y ignora las de ENTREGO", () => {
    const latest = latestMetricsTrackingRequest([
      trackingRequest({ id: "t1", status: "completada", requestedAt: "2026-12-18T10:00:00Z" }),
      {
        id: "e1",
        clientId: client.id,
        requestedBy: "ceo@evo.test",
        requestedAt: "2026-12-20T10:00:00Z",
        targetBot: "ENTREGO",
        promptPayload: "{}",
        status: "pendiente",
      },
      trackingRequest({ id: "t2", status: "pendiente", requestedAt: "2026-12-19T10:00:00Z" }),
    ]);

    expect(latest?.id).toBe("t2");
    expect(latest?.status).toBe("pendiente");
  });
});
