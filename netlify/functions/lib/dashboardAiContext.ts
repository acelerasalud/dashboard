export type QuerySlice = {
  readonly source: string;
  readonly ok: boolean;
  readonly error?: string;
  readonly data: unknown;
};

export type ClientDetailSlice = {
  readonly clientId: string;
  readonly clientName: string;
  readonly monthly: QuerySlice;
  readonly weekly: QuerySlice;
  readonly decisions: QuerySlice;
};

export type DashboardAiSnapshot = {
  readonly generatedAt: string;
  readonly activeContext: {
    readonly activeTab?: string;
    readonly clientId?: string;
    readonly clientName?: string;
  };
  readonly caja: {
    readonly cerradoMonthly: QuerySlice;
    readonly funnelMonthly: QuerySlice;
    readonly closersMonthly: QuerySlice;
  };
  readonly adquisicion: {
    readonly summary: QuerySlice;
    readonly zerochats: QuerySlice;
    readonly calls: QuerySlice;
  };
  readonly entrega: {
    readonly global: QuerySlice;
    readonly mentors: QuerySlice;
    readonly clients: QuerySlice;
    readonly alerts: QuerySlice;
  };
  readonly contenido: {
    readonly calendarSummary: QuerySlice;
    readonly botCreations: QuerySlice;
    readonly fathomIdeas: QuerySlice;
  };
  readonly conocimientos: {
    readonly summary: QuerySlice;
    readonly resources: QuerySlice;
  };
  readonly clientDetails: readonly ClientDetailSlice[];
};

const CLIENT_KEY_FIELDS = [
  "id",
  "client_name",
  "mentor_name",
  "program",
  "delivery_status",
  "sales_reported_count",
  "open_alerts_count",
  "critical_alerts_count",
  "weeks_with_metrics_count",
  "status_summary",
] as const;

function asRows(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object");
  }
  if (data && typeof data === "object") {
    return [data as Record<string, unknown>];
  }
  return [];
}

function pickFields(row: Record<string, unknown>, fields: readonly string[]): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const field of fields) {
    if (field in row) {
      picked[field] = row[field];
    }
  }
  return picked;
}

function countBy(rows: readonly Record<string, unknown>[], field: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of rows) {
    const key = String(row[field] ?? "sin_dato");
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export function summarizeZerochats(data: unknown): Record<string, unknown> {
  const rows = asRows(data);
  const pending = rows.filter((row) => row.status === "pendiente" || row.status === "en_seguimiento");
  return {
    total: rows.length,
    by_status: countBy(rows, "status"),
    by_priority: countBy(rows, "priority"),
    pending_high_priority: pending
      .filter((row) => row.priority === "alta")
      .slice(0, 20)
      .map((row) =>
        pickFields(row, [
          "contact_name",
          "instagram_handle",
          "channel",
          "priority",
          "status",
          "followup_reason",
          "last_interaction_at",
          "assigned_to",
        ]),
      ),
  };
}

export function summarizeCallFollowups(data: unknown): Record<string, unknown> {
  const rows = asRows(data);
  const open = rows.filter((row) => row.followup_status === "pendiente" || row.followup_status === "contactado");
  return {
    total: rows.length,
    by_followup_status: countBy(rows, "followup_status"),
    by_priority: countBy(rows, "priority"),
    by_call_status: countBy(rows, "call_status"),
    with_fathom: rows.filter((row) => row.has_fathom === true).length,
    without_fathom: rows.filter((row) => row.has_fathom === false).length,
    open_high_priority: open
      .filter((row) => row.priority === "alta")
      .slice(0, 20)
      .map((row) =>
        pickFields(row, [
          "contact_name",
          "closer_name",
          "funnel",
          "call_date",
          "call_status",
          "followup_status",
          "priority",
          "main_objection",
          "recommended_followup",
          "has_fathom",
        ]),
      ),
  };
}

export function compactDeliveryClients(data: unknown): Record<string, unknown>[] {
  return asRows(data).map((row) => pickFields(row, CLIENT_KEY_FIELDS));
}

export function compactOpenAlerts(data: unknown): Record<string, unknown>[] {
  return asRows(data)
    .filter((row) => row.status === "abierta" || row.status === "en_curso")
    .map((row) =>
      pickFields(row, [
        "id",
        "client_id",
        "client_name",
        "mentor_name",
        "program",
        "delivery_status",
        "severity",
        "title",
        "description",
        "status",
        "detected_at",
      ]),
    );
}

const KNOWLEDGE_KEY_FIELDS = [
  "title",
  "category",
  "subcategory",
  "author_or_source",
  "published_date",
  "url",
  "platform",
  "tags",
  "is_featured",
] as const;

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

function questionTokens(question: string): readonly string[] {
  return normalizeSearch(question)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
}

function knowledgeHaystack(row: Record<string, unknown>): string {
  const tags = Array.isArray(row.tags) ? row.tags.map((tag) => String(tag)).join(" ") : "";
  return normalizeSearch(
    [row.title, row.author_or_source, row.summary, row.subcategory, row.category, tags]
      .map((value) => (typeof value === "string" ? value : ""))
      .join(" "),
  );
}

export function selectKnowledgeResourcesForAi(data: unknown, question: string): Record<string, unknown>[] {
  const rows = asRows(data);
  const tokens = questionTokens(question);
  const selected = new Map<string, Record<string, unknown>>();

  function remember(row: Record<string, unknown>) {
    const key = typeof row.id === "string" ? row.id : `${String(row.title)}:${String(row.url)}`;
    if (!selected.has(key)) {
      selected.set(key, pickFields(row, KNOWLEDGE_KEY_FIELDS));
    }
  }

  for (const row of rows) {
    if (row.is_featured === true) remember(row);
  }
  for (const row of rows) {
    if (row.category === "libro") remember(row);
  }
  if (tokens.length > 0) {
    for (const row of rows) {
      const haystack = knowledgeHaystack(row);
      if (tokens.some((token) => haystack.includes(token))) {
        remember(row);
      }
    }
  }
  const recentInformes = rows
    .filter((row) => row.category === "informe")
    .slice()
    .sort((left, right) => String(right.published_date ?? "").localeCompare(String(left.published_date ?? "")))
    .slice(0, 15);
  for (const row of recentInformes) {
    remember(row);
  }

  return [...selected.values()];
}

function formatSlice(slice: QuerySlice): string {
  if (!slice.ok) {
    return `FUENTE ${slice.source}: NO DISPONIBLE (${slice.error ?? "error desconocido"})`;
  }
  return `FUENTE ${slice.source}:\n${JSON.stringify(slice.data, null, 2)}`;
}

export function buildDashboardContextBlock(snapshot: DashboardAiSnapshot): string {
  const sections = [
    `CONTEXTO REAL DEL DASHBOARD DE DIRECCIÓN EVO`,
    `Generado en: ${snapshot.generatedAt}`,
    `Pestaña activa: ${snapshot.activeContext.activeTab ?? "no indicada"}`,
    `Alumno activo: ${snapshot.activeContext.clientName ?? "ninguno"} (${snapshot.activeContext.clientId ?? "sin id"})`,
    "",
    "## Caja y ventas",
    formatSlice(snapshot.caja.cerradoMonthly),
    formatSlice(snapshot.caja.funnelMonthly),
    formatSlice(snapshot.caja.closersMonthly),
    "",
    "## Adquisición",
    formatSlice(snapshot.adquisicion.summary),
    formatSlice({
      ...snapshot.adquisicion.zerochats,
      data: snapshot.adquisicion.zerochats.ok
        ? summarizeZerochats(snapshot.adquisicion.zerochats.data)
        : snapshot.adquisicion.zerochats.data,
    }),
    formatSlice({
      ...snapshot.adquisicion.calls,
      data: snapshot.adquisicion.calls.ok
        ? summarizeCallFollowups(snapshot.adquisicion.calls.data)
        : snapshot.adquisicion.calls.data,
    }),
    "",
    "## Control de entrega",
    formatSlice(snapshot.entrega.global),
    formatSlice(snapshot.entrega.mentors),
    formatSlice({
      ...snapshot.entrega.clients,
      data: snapshot.entrega.clients.ok ? compactDeliveryClients(snapshot.entrega.clients.data) : snapshot.entrega.clients.data,
    }),
    formatSlice({
      ...snapshot.entrega.alerts,
      data: snapshot.entrega.alerts.ok ? compactOpenAlerts(snapshot.entrega.alerts.data) : snapshot.entrega.alerts.data,
    }),
    "",
    "## Contenido",
    formatSlice(snapshot.contenido.calendarSummary),
    formatSlice(snapshot.contenido.botCreations),
    formatSlice(snapshot.contenido.fathomIdeas),
    "",
    "## Conocimientos",
    formatSlice(snapshot.conocimientos.summary),
    formatSlice(snapshot.conocimientos.resources),
  ];

  if (snapshot.clientDetails.length > 0) {
    sections.push("", "## Detalle de alumnos consultados");
    for (const detail of snapshot.clientDetails) {
      sections.push(
        `### ${detail.clientName} (${detail.clientId})`,
        formatSlice(detail.monthly),
        formatSlice(detail.weekly),
        formatSlice(detail.decisions),
      );
    }
  }

  return sections.join("\n");
}

export function sliceFromResult(source: string, result: PromiseSettledResult<{ data: unknown; error: { message: string } | null }>): QuerySlice {
  if (result.status === "rejected") {
    const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
    return { source, ok: false, error: reason, data: null };
  }
  if (result.value.error) {
    return { source, ok: false, error: result.value.error.message, data: null };
  }
  return { source, ok: true, data: result.value.data ?? null };
}
