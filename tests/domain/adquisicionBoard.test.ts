import { describe, expect, it } from "vitest";
import {
  computeAcquisitionSummary,
  filterCallFollowups,
  filterZeroChatsLeads,
  pendingCallsWithFathom,
} from "../../src/domain/adquisicion/filters";
import {
  DEFAULT_CALL_FOLLOWUP_FILTERS,
  DEFAULT_ZEROCHATS_FILTERS,
  type CallFollowup,
  type ZeroChatsLead,
} from "../../src/domain/adquisicion/entities";
import {
  validateCallFollowupTransition,
  validateZeroChatsTransition,
} from "../../src/domain/adquisicion/status";

const leads: ZeroChatsLead[] = [
  {
    id: "z1",
    zerochatsContactId: "c1",
    contactName: "Laura Fernández",
    instagramHandle: "@tu_salud_en_forma",
    channel: "instagram",
    lastInteractionAt: "2026-12-20T19:42:15.000Z",
    tags: ["lead"],
    conversationSnippet: "Quiere escalar",
    followupReason: "Confirmar llamada",
    priority: "alta",
    status: "pendiente",
    assignedTo: null,
    sourceUrl: null,
    syncedAt: "2026-12-20T20:00:00.000Z",
  },
  {
    id: "z2",
    zerochatsContactId: "c2",
    contactName: "Omar D",
    instagramHandle: "@beltranomarortiz",
    channel: "instagram",
    lastInteractionAt: "2026-12-20T16:41:09.000Z",
    tags: ["lead"],
    conversationSnippet: null,
    followupReason: "Cerrar hora",
    priority: "media",
    status: "en_seguimiento",
    assignedTo: null,
    sourceUrl: null,
    syncedAt: "2026-12-20T20:00:00.000Z",
  },
  {
    id: "z3",
    zerochatsContactId: "c3",
    contactName: "Lead baja",
    instagramHandle: "@otro",
    channel: "instagram",
    lastInteractionAt: "2026-12-10T10:00:00.000Z",
    tags: [],
    conversationSnippet: null,
    followupReason: "Más adelante",
    priority: "baja",
    status: "descartado",
    assignedTo: null,
    sourceUrl: null,
    syncedAt: "2026-12-20T20:00:00.000Z",
  },
];

function call(overrides: Partial<CallFollowup> & Pick<CallFollowup, "id" | "contactName">): CallFollowup {
  return {
    salesCallId: null,
    nexusOpportunityId: null,
    nexusContactId: overrides.id,
    contactEmail: "lead@evo.test",
    contactPhone: "600000000",
    funnel: "webinar",
    closerCode: "alex",
    closerName: "Alex",
    callDate: "2026-12-11",
    pipelineStage: null,
    callStatus: "no_compra",
    fathomRecordingId: "rec",
    fathomUrl: "https://fathom.video/share/x",
    fathomSummary: "Resumen",
    mainObjection: "Inversión",
    recommendedFollowup: "Plan de pago",
    hasFathom: true,
    priority: "alta",
    followupStatus: "pendiente",
    syncedAt: "2026-12-20T20:00:00.000Z",
    ...overrides,
  };
}

const calls: CallFollowup[] = [
  call({ id: "c1", contactName: "Paula Lucas" }),
  call({
    id: "c2",
    contactName: "Vítor García",
    funnel: "social",
    closerCode: "andrea",
    closerName: "Andrea",
    hasFathom: false,
    fathomRecordingId: null,
    fathomUrl: null,
    followupStatus: "contactado",
    priority: "media",
  }),
  call({
    id: "c3",
    contactName: "Sin closer",
    funnel: "vsl",
    closerCode: null,
    closerName: "Sin asignar",
    followupStatus: "reagendado",
    priority: "baja",
  }),
];

describe("tablero de adquisición", () => {
  it("filtra ZeroChats por prioridad, estado y handle", () => {
    expect(filterZeroChatsLeads(leads, { ...DEFAULT_ZEROCHATS_FILTERS, priority: "alta" })).toHaveLength(1);
    expect(filterZeroChatsLeads(leads, { ...DEFAULT_ZEROCHATS_FILTERS, status: "en_seguimiento" })[0]?.id).toBe("z2");
    expect(filterZeroChatsLeads(leads, { ...DEFAULT_ZEROCHATS_FILTERS, query: "tu_salud" })[0]?.contactName).toBe(
      "Laura Fernández",
    );
    expect(filterZeroChatsLeads(leads, { ...DEFAULT_ZEROCHATS_FILTERS, query: "@otro" })).toHaveLength(1);
  });

  it("filtra llamadas por embudo, closer, prioridad, estado y Fathom", () => {
    expect(filterCallFollowups(calls, { ...DEFAULT_CALL_FOLLOWUP_FILTERS, funnel: "social" })).toHaveLength(1);
    expect(filterCallFollowups(calls, { ...DEFAULT_CALL_FOLLOWUP_FILTERS, closer: "sin_asignar" })[0]?.id).toBe("c3");
    expect(filterCallFollowups(calls, { ...DEFAULT_CALL_FOLLOWUP_FILTERS, closer: "andrea" })[0]?.contactName).toBe(
      "Vítor García",
    );
    expect(filterCallFollowups(calls, { ...DEFAULT_CALL_FOLLOWUP_FILTERS, status: "reagendado" })).toHaveLength(1);
    expect(filterCallFollowups(calls, { ...DEFAULT_CALL_FOLLOWUP_FILTERS, onlyWithFathom: true })).toHaveLength(2);
    expect(filterCallFollowups(calls, { ...DEFAULT_CALL_FOLLOWUP_FILTERS, query: "vitor" })[0]?.id).toBe("c2");
  });

  it("valida transiciones de estado y recalcula KPIs", () => {
    expect(validateZeroChatsTransition("pendiente", "agendado").ok).toBe(true);
    expect(validateZeroChatsTransition("pendiente", "contactado").ok).toBe(false);
    expect(validateCallFollowupTransition("pendiente", "reagendado").ok).toBe(true);
    expect(validateCallFollowupTransition("pendiente", "agendado").ok).toBe(false);
    expect(validateCallFollowupTransition("descartado", "descartado").ok).toBe(true);

    const summary = computeAcquisitionSummary(leads, calls);
    expect(summary.zerochatsPendientes).toBe(1);
    expect(summary.zerochatsAlta).toBe(1);
    expect(summary.callsPendientes).toBe(1);
    expect(summary.callsWithFathom).toBe(2);
    expect(pendingCallsWithFathom(calls)).toBe(1);
  });
});
