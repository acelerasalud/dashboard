export const ACQUISITION_PRIORITIES = ["alta", "media", "baja"] as const;
export type AcquisitionPriority = (typeof ACQUISITION_PRIORITIES)[number];

export const ZEROCHATS_STATUSES = ["pendiente", "en_seguimiento", "agendado", "descartado"] as const;
export type ZeroChatsStatus = (typeof ZEROCHATS_STATUSES)[number];

export const CALL_FOLLOWUP_STATUSES = ["pendiente", "contactado", "reagendado", "descartado"] as const;
export type CallFollowupStatus = (typeof CALL_FOLLOWUP_STATUSES)[number];

export const CALL_STATUSES = ["no_compra", "seguimiento", "asistida"] as const;
export type CallStatus = (typeof CALL_STATUSES)[number];

export const ACQUISITION_FUNNELS = ["vsl", "social", "webinar", "backend", "other"] as const;
export type AcquisitionFunnel = (typeof ACQUISITION_FUNNELS)[number];

export const ACQUISITION_CLOSER_FILTERS = ["all", "alex", "andrea", "ruben", "sin_asignar"] as const;
export type AcquisitionCloserFilter = (typeof ACQUISITION_CLOSER_FILTERS)[number];

export const ADQUISICION_SUBTABS = ["zerochats", "llamadas"] as const;
export type AdquisicionSubtab = (typeof ADQUISICION_SUBTABS)[number];

export type AcquisitionSummary = {
  readonly zerochatsTotal: number;
  readonly zerochatsPendientes: number;
  readonly zerochatsEnSeguimiento: number;
  readonly zerochatsAgendados: number;
  readonly zerochatsDescartados: number;
  readonly zerochatsAlta: number;
  readonly zerochatsMedia: number;
  readonly zerochatsBaja: number;
  readonly callsTotal: number;
  readonly callsPendientes: number;
  readonly callsContactados: number;
  readonly callsReagendados: number;
  readonly callsDescartados: number;
  readonly callsWithFathom: number;
  readonly callsWithoutFathom: number;
  readonly callsAlta: number;
  readonly callsMedia: number;
  readonly callsBaja: number;
  readonly lastSyncedAt: string | null;
};

export type ZeroChatsLead = {
  readonly id: string;
  readonly zerochatsContactId: string;
  readonly contactName: string;
  readonly instagramHandle: string | null;
  readonly channel: string;
  readonly lastInteractionAt: string;
  readonly tags: readonly string[];
  readonly conversationSnippet: string | null;
  readonly followupReason: string;
  readonly priority: AcquisitionPriority;
  readonly status: ZeroChatsStatus;
  readonly assignedTo: string | null;
  readonly sourceUrl: string | null;
  readonly syncedAt: string;
};

export type CallFollowup = {
  readonly id: string;
  readonly salesCallId: string | null;
  readonly nexusOpportunityId: string | null;
  readonly nexusContactId: string;
  readonly contactName: string;
  readonly contactEmail: string | null;
  readonly contactPhone: string | null;
  readonly funnel: AcquisitionFunnel;
  readonly closerCode: string | null;
  readonly closerName: string;
  readonly callDate: string;
  readonly pipelineStage: string | null;
  readonly callStatus: CallStatus;
  readonly fathomRecordingId: string | null;
  readonly fathomUrl: string | null;
  readonly fathomSummary: string | null;
  readonly mainObjection: string | null;
  readonly recommendedFollowup: string | null;
  readonly hasFathom: boolean;
  readonly priority: AcquisitionPriority;
  readonly followupStatus: CallFollowupStatus;
  readonly syncedAt: string;
};

export type ZeroChatsFilters = {
  readonly priority: AcquisitionPriority | "all";
  readonly status: ZeroChatsStatus | "all";
  readonly query: string;
};

export type CallFollowupFilters = {
  readonly funnel: AcquisitionFunnel | "all";
  readonly closer: AcquisitionCloserFilter;
  readonly priority: AcquisitionPriority | "all";
  readonly status: CallFollowupStatus | "all";
  readonly onlyWithFathom: boolean;
  readonly query: string;
};

export const DEFAULT_ZEROCHATS_FILTERS: ZeroChatsFilters = {
  priority: "all",
  status: "all",
  query: "",
};

export const DEFAULT_CALL_FOLLOWUP_FILTERS: CallFollowupFilters = {
  funnel: "all",
  closer: "all",
  priority: "all",
  status: "all",
  onlyWithFathom: false,
  query: "",
};
