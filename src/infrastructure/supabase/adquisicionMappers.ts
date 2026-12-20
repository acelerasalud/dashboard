import {
  ACQUISITION_FUNNELS,
  ACQUISITION_PRIORITIES,
  CALL_FOLLOWUP_STATUSES,
  CALL_STATUSES,
  ZEROCHATS_STATUSES,
  type AcquisitionFunnel,
  type AcquisitionPriority,
  type AcquisitionSummary,
  type CallFollowup,
  type CallFollowupStatus,
  type CallStatus,
  type ZeroChatsLead,
  type ZeroChatsStatus,
} from "../../domain/adquisicion/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import {
  asBoolean,
  asNumber,
  asString,
  asStringOrNull,
  type MappingError,
} from "./mappers";

type Row = Record<string, unknown>;

function requireRow(value: unknown, label: string): Result<Row, MappingError> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return ok(value as Row);
  }
  return err({ code: "mapping", message: `Fila inválida en ${label}` });
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], field: string): Result<T, MappingError> {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) {
    return ok(value as T);
  }
  return err({ code: "mapping", message: `Valor no permitido en ${field}: ${String(value)}` });
}

function asStringArray(value: unknown, field: string): Result<readonly string[], MappingError> {
  if (value === null || value === undefined) {
    return ok([]);
  }
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return ok(value);
  }
  return err({ code: "mapping", message: `Lista de texto inválida: ${field}` });
}

function asIsoString(value: unknown, field: string): Result<string, MappingError> {
  if (typeof value === "string" && value.trim() !== "") {
    return ok(value);
  }
  return err({ code: "mapping", message: `Fecha/hora inválida: ${field}` });
}

function asDateOnly(value: unknown, field: string): Result<string, MappingError> {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return ok(value.slice(0, 10));
  }
  return err({ code: "mapping", message: `Campo de fecha inválido: ${field}` });
}

export function mapAcquisitionSummary(input: unknown): Result<AcquisitionSummary, MappingError> {
  const row = requireRow(input, "v_acquisition_summary");
  if (!row.ok) return row;
  const fields = [
    "zerochats_total",
    "zerochats_pendientes",
    "zerochats_en_seguimiento",
    "zerochats_agendados",
    "zerochats_descartados",
    "zerochats_alta",
    "zerochats_media",
    "zerochats_baja",
    "calls_total",
    "calls_pendientes",
    "calls_contactados",
    "calls_reagendados",
    "calls_descartados",
    "calls_with_fathom",
    "calls_without_fathom",
    "calls_alta",
    "calls_media",
    "calls_baja",
  ] as const;
  const numbers: Record<(typeof fields)[number], number> = {} as Record<(typeof fields)[number], number>;
  for (const field of fields) {
    const parsed = asNumber(row.value[field], field);
    if (!parsed.ok) return parsed;
    numbers[field] = parsed.value;
  }
  return ok({
    zerochatsTotal: numbers.zerochats_total,
    zerochatsPendientes: numbers.zerochats_pendientes,
    zerochatsEnSeguimiento: numbers.zerochats_en_seguimiento,
    zerochatsAgendados: numbers.zerochats_agendados,
    zerochatsDescartados: numbers.zerochats_descartados,
    zerochatsAlta: numbers.zerochats_alta,
    zerochatsMedia: numbers.zerochats_media,
    zerochatsBaja: numbers.zerochats_baja,
    callsTotal: numbers.calls_total,
    callsPendientes: numbers.calls_pendientes,
    callsContactados: numbers.calls_contactados,
    callsReagendados: numbers.calls_reagendados,
    callsDescartados: numbers.calls_descartados,
    callsWithFathom: numbers.calls_with_fathom,
    callsWithoutFathom: numbers.calls_without_fathom,
    callsAlta: numbers.calls_alta,
    callsMedia: numbers.calls_media,
    callsBaja: numbers.calls_baja,
    lastSyncedAt: asStringOrNull(row.value.last_synced_at),
  });
}

export function mapZeroChatsLead(input: unknown): Result<ZeroChatsLead, MappingError> {
  const row = requireRow(input, "v_acquisition_zerochats");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const contactId = asString(row.value.zerochats_contact_id, "zerochats_contact_id");
  const name = asString(row.value.contact_name, "contact_name");
  const channel = asString(row.value.channel, "channel");
  const lastInteraction = asIsoString(row.value.last_interaction_at, "last_interaction_at");
  const tags = asStringArray(row.value.tags, "tags");
  const reason = asString(row.value.followup_reason, "followup_reason");
  const priority = asEnum(row.value.priority, ACQUISITION_PRIORITIES, "priority");
  const status = asEnum(row.value.status, ZEROCHATS_STATUSES, "status");
  const syncedAt = asIsoString(row.value.synced_at, "synced_at");
  for (const result of [id, contactId, name, channel, lastInteraction, tags, reason, priority, status, syncedAt]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    zerochatsContactId: (contactId as { value: string }).value,
    contactName: (name as { value: string }).value,
    instagramHandle: asStringOrNull(row.value.instagram_handle),
    channel: (channel as { value: string }).value,
    lastInteractionAt: (lastInteraction as { value: string }).value,
    tags: (tags as { value: readonly string[] }).value,
    conversationSnippet: asStringOrNull(row.value.conversation_snippet),
    followupReason: (reason as { value: string }).value,
    priority: (priority as { value: AcquisitionPriority }).value,
    status: (status as { value: ZeroChatsStatus }).value,
    assignedTo: asStringOrNull(row.value.assigned_to),
    sourceUrl: asStringOrNull(row.value.source_url),
    syncedAt: (syncedAt as { value: string }).value,
  });
}

export function mapCallFollowup(input: unknown): Result<CallFollowup, MappingError> {
  const row = requireRow(input, "v_acquisition_call_followups");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const nexusContactId = asString(row.value.nexus_contact_id, "nexus_contact_id");
  const name = asString(row.value.contact_name, "contact_name");
  const funnel = asEnum(row.value.funnel, ACQUISITION_FUNNELS, "funnel");
  const closerName = asString(row.value.closer_name, "closer_name");
  const callDate = asDateOnly(row.value.call_date, "call_date");
  const callStatus = asEnum(row.value.call_status, CALL_STATUSES, "call_status");
  const hasFathom = asBoolean(row.value.has_fathom, "has_fathom");
  const priority = asEnum(row.value.priority, ACQUISITION_PRIORITIES, "priority");
  const followupStatus = asEnum(row.value.followup_status, CALL_FOLLOWUP_STATUSES, "followup_status");
  const syncedAt = asIsoString(row.value.synced_at, "synced_at");
  for (const result of [id, nexusContactId, name, funnel, closerName, callDate, callStatus, hasFathom, priority, followupStatus, syncedAt]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    salesCallId: asStringOrNull(row.value.sales_call_id),
    nexusOpportunityId: asStringOrNull(row.value.nexus_opportunity_id),
    nexusContactId: (nexusContactId as { value: string }).value,
    contactName: (name as { value: string }).value,
    contactEmail: asStringOrNull(row.value.contact_email),
    contactPhone: asStringOrNull(row.value.contact_phone),
    funnel: (funnel as { value: AcquisitionFunnel }).value,
    closerCode: asStringOrNull(row.value.closer_code),
    closerName: (closerName as { value: string }).value,
    callDate: (callDate as { value: string }).value,
    pipelineStage: asStringOrNull(row.value.pipeline_stage),
    callStatus: (callStatus as { value: CallStatus }).value,
    fathomRecordingId: asStringOrNull(row.value.fathom_recording_id),
    fathomUrl: asStringOrNull(row.value.fathom_url),
    fathomSummary: asStringOrNull(row.value.fathom_summary),
    mainObjection: asStringOrNull(row.value.main_objection),
    recommendedFollowup: asStringOrNull(row.value.recommended_followup),
    hasFathom: (hasFathom as { value: boolean }).value,
    priority: (priority as { value: AcquisitionPriority }).value,
    followupStatus: (followupStatus as { value: CallFollowupStatus }).value,
    syncedAt: (syncedAt as { value: string }).value,
  });
}
