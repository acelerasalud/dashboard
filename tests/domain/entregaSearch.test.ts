import { describe, expect, it } from "vitest";
import type { DeliveryClient } from "../../src/domain/entrega/entities";
import { filterClientsByMentorAndStatus, searchDeliveryClients } from "../../src/domain/entrega/search";

function client(overrides: Partial<DeliveryClient> & Pick<DeliveryClient, "id" | "clientName">): DeliveryClient {
  return {
    mentorCode: "alicia",
    mentorName: "Alicia",
    program: "Acelera",
    slackChannelId: "C1",
    slackChannelName: "ana tortonda",
    slackChannelUrl: null,
    driveSheetId: null,
    driveSheetUrl: null,
    hasLaunched: true,
    deliveryStatus: "vendiendo",
    lastActivityAt: null,
    salesReportedCount: 0,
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

const roster = [
  client({ id: "1", clientName: "Ana Tortonda" }),
  client({
    id: "2",
    clientName: "Sandra Sempere",
    mentorCode: "ferran",
    mentorName: "Ferran",
    program: "Escala",
    slackChannelName: "sandra sempere",
    deliveryStatus: "estancado",
  }),
  client({
    id: "3",
    clientName: "Mercè",
    mentorCode: "ferran",
    mentorName: "Ferran",
    program: "Escala",
    slackChannelName: "mercè",
  }),
];

describe("buscador global de nutricionistas", () => {
  it("encuentra por nombre, mentor, programa o canal de Slack", () => {
    expect(searchDeliveryClients(roster, "ana").map((item) => item.id)).toEqual(["1"]);
    expect(searchDeliveryClients(roster, "ferran").map((item) => item.id)).toEqual(["2", "3"]);
    expect(searchDeliveryClients(roster, "escala").map((item) => item.id)).toEqual(["2", "3"]);
    expect(searchDeliveryClients(roster, "sandra sempere").map((item) => item.id)).toEqual(["2"]);
  });

  it("ignora acentos y no devuelve nada con consulta vacía", () => {
    expect(searchDeliveryClients(roster, "merce").map((item) => item.id)).toEqual(["3"]);
    expect(searchDeliveryClients(roster, "   ")).toEqual([]);
  });

  it("filtra la cartera de un mentor por estado", () => {
    expect(filterClientsByMentorAndStatus(roster, "ferran", "todos")).toHaveLength(2);
    expect(filterClientsByMentorAndStatus(roster, "ferran", "estancado").map((item) => item.id)).toEqual(["2"]);
    expect(filterClientsByMentorAndStatus(roster, "alicia", "sin_lanzar")).toEqual([]);
  });
});
