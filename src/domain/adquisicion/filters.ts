import type {
  AcquisitionPriority,
  AcquisitionSummary,
  CallFollowup,
  CallFollowupFilters,
  ZeroChatsFilters,
  ZeroChatsLead,
} from "./entities";

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function matchesQuery(haystacks: readonly (string | null | undefined)[], query: string): boolean {
  const needle = normalize(query).replace(/^@/, "");
  if (!needle) {
    return true;
  }
  return haystacks.some((item) => {
    if (!item) return false;
    return normalize(item).replace(/^@/, "").includes(needle);
  });
}

export function filterZeroChatsLeads(
  leads: readonly ZeroChatsLead[],
  filters: ZeroChatsFilters,
): readonly ZeroChatsLead[] {
  return leads.filter((lead) => {
    if (filters.priority !== "all" && lead.priority !== filters.priority) {
      return false;
    }
    if (filters.status !== "all" && lead.status !== filters.status) {
      return false;
    }
    return matchesQuery([lead.contactName, lead.instagramHandle], filters.query);
  });
}

export function filterCallFollowups(
  rows: readonly CallFollowup[],
  filters: CallFollowupFilters,
): readonly CallFollowup[] {
  return rows.filter((row) => {
    if (filters.funnel !== "all" && row.funnel !== filters.funnel) {
      return false;
    }
    if (filters.closer === "sin_asignar") {
      if (row.closerCode) {
        return false;
      }
    } else if (filters.closer !== "all" && row.closerCode !== filters.closer) {
      return false;
    }
    if (filters.priority !== "all" && row.priority !== filters.priority) {
      return false;
    }
    if (filters.status !== "all" && row.followupStatus !== filters.status) {
      return false;
    }
    if (filters.onlyWithFathom && !row.hasFathom) {
      return false;
    }
    return matchesQuery(
      [row.contactName, row.contactEmail, row.contactPhone, row.closerName, row.mainObjection],
      filters.query,
    );
  });
}

function countPriorityOpenZeroChats(leads: readonly ZeroChatsLead[], priority: AcquisitionPriority): number {
  return leads.filter(
    (lead) => lead.priority === priority && (lead.status === "pendiente" || lead.status === "en_seguimiento"),
  ).length;
}

function countPriorityOpenCalls(rows: readonly CallFollowup[], priority: AcquisitionPriority): number {
  return rows.filter(
    (row) => row.priority === priority && (row.followupStatus === "pendiente" || row.followupStatus === "contactado"),
  ).length;
}

/** Recalcula el resumen con las mismas reglas que `v_acquisition_summary`. */
export function computeAcquisitionSummary(
  leads: readonly ZeroChatsLead[],
  calls: readonly CallFollowup[],
  lastSyncedAt: string | null = null,
): AcquisitionSummary {
  const synced = [lastSyncedAt, ...leads.map((lead) => lead.syncedAt), ...calls.map((row) => row.syncedAt)]
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1) ?? null;

  return {
    zerochatsTotal: leads.length,
    zerochatsPendientes: leads.filter((lead) => lead.status === "pendiente").length,
    zerochatsEnSeguimiento: leads.filter((lead) => lead.status === "en_seguimiento").length,
    zerochatsAgendados: leads.filter((lead) => lead.status === "agendado").length,
    zerochatsDescartados: leads.filter((lead) => lead.status === "descartado").length,
    zerochatsAlta: countPriorityOpenZeroChats(leads, "alta"),
    zerochatsMedia: countPriorityOpenZeroChats(leads, "media"),
    zerochatsBaja: countPriorityOpenZeroChats(leads, "baja"),
    callsTotal: calls.length,
    callsPendientes: calls.filter((row) => row.followupStatus === "pendiente").length,
    callsContactados: calls.filter((row) => row.followupStatus === "contactado").length,
    callsReagendados: calls.filter((row) => row.followupStatus === "reagendado").length,
    callsDescartados: calls.filter((row) => row.followupStatus === "descartado").length,
    callsWithFathom: calls.filter((row) => row.hasFathom).length,
    callsWithoutFathom: calls.filter((row) => !row.hasFathom).length,
    callsAlta: countPriorityOpenCalls(calls, "alta"),
    callsMedia: countPriorityOpenCalls(calls, "media"),
    callsBaja: countPriorityOpenCalls(calls, "baja"),
    lastSyncedAt: synced,
  };
}

export function pendingCallsWithFathom(calls: readonly CallFollowup[]): number {
  return calls.filter((row) => row.followupStatus === "pendiente" && row.hasFathom).length;
}

export function inFollowupTotal(summary: AcquisitionSummary): number {
  return summary.zerochatsEnSeguimiento + summary.callsReagendados;
}
