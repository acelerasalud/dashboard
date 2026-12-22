import { safeHttpUrl } from "./safeUrl";

export const SIN_DATO_LABEL = "Sin dato";

export type DossierLoadState = "ready" | "missing" | "error";

export type DossierBlock<T> =
  | { readonly status: "ok"; readonly value: T }
  | { readonly status: "empty" }
  | { readonly status: "unexpected" };

export type DossierGoals = {
  readonly proposal: string;
  readonly source: string;
  readonly objectives: readonly string[];
  readonly guarantee: string;
};

export type DossierPillar = {
  readonly key: string;
  readonly label: string;
  readonly status: string;
  readonly detail: string;
  readonly done: string | null;
  readonly notDone: string | null;
};

export type DossierHistory = {
  readonly summary: string;
  readonly pillars: readonly DossierPillar[];
};

export type DossierMonthPoint = {
  readonly key: string;
  readonly label: string;
  readonly partial: boolean;
  readonly inversion: number | null;
  readonly followers: number | null;
  readonly calls: number | null;
  readonly sales: number | null;
  readonly cacRelative: number | null;
  readonly revenue: number | null;
};

export type DossierWeekRow = {
  readonly monthKey: string;
  readonly monthLabel: string;
  readonly weekLabel: string;
  readonly dates: string;
  readonly inversion: number | null;
  readonly followers: number | null;
  readonly calls: number | null;
  readonly sales: number | null;
  readonly cacRelative: number | null;
  readonly revenue: number | null;
  readonly note: string | null;
};

export type DossierMetrics = {
  readonly months: readonly DossierMonthPoint[];
  readonly weeks: readonly DossierWeekRow[];
  readonly hasCacRelative: boolean;
  readonly hasRevenue: boolean;
};

export type DossierBottleneck = {
  readonly id: string;
  readonly title: string;
  readonly explanation: string;
  readonly priority: string;
};

export type DossierDebate = {
  readonly interpretation: string;
  readonly bottlenecks: readonly DossierBottleneck[];
  readonly nextSteps: readonly string[];
  readonly url: string | null;
};

export type DossierChecklistItem = {
  readonly id: string;
  readonly priority: string;
  readonly action: string;
  readonly deadline: string;
  readonly successMetric: string;
  readonly status: string;
};

export type DossierIgMetaAudit = {
  readonly instagramSummary: string;
  readonly metaAdsSummary: string;
  readonly libraryUrl: string | null;
  readonly verifiedCaptures: readonly string[];
};

export type ClientDossier = {
  readonly clientId: string;
  readonly schemaVersion: string | null;
  readonly generatedAt: string | null;
  readonly portfolioStatus: string;
  readonly entryProposal: string;
  readonly goals: DossierBlock<DossierGoals>;
  readonly history: DossierBlock<DossierHistory>;
  readonly metrics: DossierBlock<DossierMetrics>;
  readonly debate: DossierBlock<DossierDebate>;
  readonly checklist: DossierBlock<readonly DossierChecklistItem[]>;
  readonly igMetaAudit: DossierBlock<DossierIgMetaAudit>;
  readonly missingData: DossierBlock<readonly string[]>;
  readonly bookUrl: string | null;
};

export type DossierRecord = {
  readonly clientId: string;
  readonly schemaVersion: string | null;
  readonly generatedAt: string | null;
  readonly portfolioStatus: string | null;
  readonly entryProposal: string | null;
  readonly goals: unknown;
  readonly historyPillars: unknown;
  readonly metrics: unknown;
  readonly claudeDebate: unknown;
  readonly actionChecklist: unknown;
  readonly igMetaAudit: unknown;
  readonly missingData: unknown;
  readonly claudeDebateUrl: string | null;
  readonly bookUrl: string | null;
};

type Row = Record<string, unknown>;

const MISSING_TOKENS = new Set(["sin dato", "sin_dato"]);

const PILLAR_LABELS: Record<string, string> = {
  pilar_1_social_media_funnel: "Pilar 1 · Social media y funnel",
  pilar_2_vsl: "Pilar 2 · VSL",
  pilar_3_webinar: "Pilar 3 · Webinar",
  paralelo_organigrama_equipo: "Paralelo · Organigrama y equipo",
  paralelo_auditoria_backend_renovaciones: "Paralelo · Auditoría de backend y renovaciones",
};

export function isMissingDossierValue(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "" || MISSING_TOKENS.has(normalized);
  }
  return false;
}

export function displayDossierText(value: unknown): string {
  if (isMissingDossierValue(value)) {
    return SIN_DATO_LABEL;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === "boolean") {
    return value ? "Sí" : "No";
  }
  return SIN_DATO_LABEL;
}

export function parseDossierNumber(value: unknown): number | null {
  if (isMissingDossierValue(value)) {
    return null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const normalized = value.trim().replace(",", ".");
    if (normalized !== "" && Number.isFinite(Number(normalized))) {
      return Number(normalized);
    }
    return null;
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const nested = value as Row;
    const fromRaw = parseDossierNumber(nested.raw);
    if (fromRaw !== null) {
      return fromRaw;
    }
    return parseDossierNumber(nested.valor ?? nested.value);
  }
  return null;
}

export function formatDossierMetric(value: number | null, kind: "eur" | "count" | "pct" = "count"): string {
  if (value === null) {
    return SIN_DATO_LABEL;
  }
  const decimals = kind === "count" && Number.isInteger(value) ? 0 : 2;
  const formatted = value.toLocaleString("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (kind === "eur") {
    return `${formatted} €`;
  }
  if (kind === "pct") {
    return `${formatted} %`;
  }
  return formatted;
}

function asObject(value: unknown): Row | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Row;
  }
  return null;
}

function firstDefined(row: Row, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(row, key) && row[key] !== undefined) {
      return row[key];
    }
  }
  return undefined;
}

function pickNumber(row: Row, keys: readonly string[]): number | null {
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(row, key)) {
      continue;
    }
    const parsed = parseDossierNumber(row[key]);
    if (parsed !== null || isMissingDossierValue(row[key])) {
      return parsed;
    }
  }
  const protocol = asObject(row.metricas_protocolo_5);
  if (protocol) {
    for (const key of keys) {
      if (protocol[key] !== undefined) {
        return parseDossierNumber(protocol[key]);
      }
    }
    if (keys.some((key) => key.includes("cac"))) {
      return parseDossierNumber(protocol.cac_relativo);
    }
  }
  return null;
}

function pickText(row: Row, keys: readonly string[]): string {
  return displayDossierText(firstDefined(row, keys));
}

function asStringList(value: unknown): readonly string[] | null {
  if (value === null || value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    return null;
  }
  return value.map((item) => displayDossierText(item));
}

function humanizeKey(key: string): string {
  return PILLAR_LABELS[key] ?? key.replace(/_/g, " ");
}

function isPartialMonth(row: Row, label: string): boolean {
  if (row.parcial === true || row.partial === true) {
    return true;
  }
  return /parcial|corte/i.test(label);
}

function monthKeyOf(row: Row): string {
  const raw = firstDefined(row, ["month", "mes", "month_key"]);
  return typeof raw === "string" && raw.trim() !== "" ? raw.trim() : "";
}

function monthLabelOf(row: Row, key: string): string {
  const raw = firstDefined(row, ["month_label", "mes_label", "label"]);
  if (typeof raw === "string" && raw.trim() !== "") {
    return raw.trim();
  }
  return key || SIN_DATO_LABEL;
}

function weekListOf(row: Row): unknown[] {
  const weeks = firstDefined(row, ["weeks", "semanas"]);
  return Array.isArray(weeks) ? weeks : [];
}

function weekLabelOf(row: Row, index: number): string {
  const raw = firstDefined(row, ["label", "semana", "week_label"]);
  if (typeof raw === "string" && raw.trim() !== "") {
    return raw.trim();
  }
  return `Semana ${index + 1}`;
}

function normalizeMonthPoint(row: Row): DossierMonthPoint {
  const key = monthKeyOf(row);
  const label = monthLabelOf(row, key);
  return {
    key: key || label,
    label,
    partial: isPartialMonth(row, label),
    inversion: pickNumber(row, ["inversion", "inversion_eur"]),
    followers: pickNumber(row, ["seguidores", "nuevos_seguidores"]),
    calls: pickNumber(row, ["llamadas"]),
    sales: pickNumber(row, ["ventas"]),
    cacRelative: pickNumber(row, ["cac_rel", "cac_relativo", "cac_relativo_pct"]),
    revenue: pickNumber(row, ["facturacion_estimada", "facturacion_estimada_eur", "facturacion"]),
  };
}

function normalizeWeekRow(row: Row, month: DossierMonthPoint, index: number): DossierWeekRow {
  const noteRaw = firstDefined(row, ["nota", "note"]);
  return {
    monthKey: month.key,
    monthLabel: month.label,
    weekLabel: weekLabelOf(row, index),
    dates: pickText(row, ["dates", "fechas"]),
    inversion: pickNumber(row, ["inversion", "inversion_eur"]),
    followers: pickNumber(row, ["seguidores", "nuevos_seguidores"]),
    calls: pickNumber(row, ["llamadas"]),
    sales: pickNumber(row, ["ventas"]),
    cacRelative: pickNumber(row, ["cac_rel", "cac_relativo", "cac_relativo_pct"]),
    revenue: pickNumber(row, ["facturacion_estimada", "facturacion_estimada_eur", "facturacion"]),
    note: isMissingDossierValue(noteRaw) ? null : displayDossierText(noteRaw),
  };
}

function seriesFromMetrics(metrics: Row): Row[] {
  const series = firstDefined(metrics, ["serie_mensual_graficas", "serieMensualGraficas"]);
  if (Array.isArray(series) && series.length > 0) {
    return series.map(asObject).filter((item): item is Row => item !== null);
  }
  const months = firstDefined(metrics, ["meses", "months"]);
  if (Array.isArray(months)) {
    return months.map(asObject).filter((item): item is Row => item !== null);
  }
  return [];
}

function monthsFromMetrics(metrics: Row): Row[] {
  const months = firstDefined(metrics, ["meses", "months"]);
  if (Array.isArray(months)) {
    return months.map(asObject).filter((item): item is Row => item !== null);
  }
  return [];
}

export function normalizeGoalsBlock(value: unknown): DossierBlock<DossierGoals> {
  if (value === null || value === undefined) {
    return { status: "empty" };
  }
  const row = asObject(value);
  if (!row) {
    return { status: "unexpected" };
  }
  const objectives = asStringList(row.objetivos_pactados ?? row.objetivos);
  if (objectives === null) {
    return { status: "unexpected" };
  }
  return {
    status: "ok",
    value: {
      proposal: displayDossierText(row.propuesta_unica_diferencial ?? row.propuesta),
      source: displayDossierText(row.fuente_propuesta ?? row.fuente),
      objectives,
      guarantee: displayDossierText(row.garantia_o_condiciones ?? row.garantia),
    },
  };
}

export function normalizeHistoryBlock(value: unknown): DossierBlock<DossierHistory> {
  if (value === null || value === undefined) {
    return { status: "empty" };
  }
  const row = asObject(value);
  if (!row) {
    return { status: "unexpected" };
  }
  const pillarsRaw = row.pilares ?? row.pillars;
  const pillars: DossierPillar[] = [];
  if (pillarsRaw !== undefined && pillarsRaw !== null) {
    const pillarObject = asObject(pillarsRaw);
    if (!pillarObject) {
      return { status: "unexpected" };
    }
    for (const [key, item] of Object.entries(pillarObject)) {
      const pillar = asObject(item);
      if (!pillar) {
        pillars.push({
          key,
          label: humanizeKey(key),
          status: displayDossierText(item),
          detail: SIN_DATO_LABEL,
          done: null,
          notDone: null,
        });
        continue;
      }
      pillars.push({
        key,
        label: humanizeKey(key),
        status: displayDossierText(pillar.estado ?? pillar.status),
        detail: displayDossierText(pillar.detalle ?? pillar.detail),
        done: pillar.hecho === undefined ? null : displayDossierText(pillar.hecho),
        notDone: pillar.no_hecho === undefined ? null : displayDossierText(pillar.no_hecho),
      });
    }
  }
  return {
    status: "ok",
    value: {
      summary: displayDossierText(row.resumen_historico ?? row.resumen),
      pillars,
    },
  };
}

export function normalizeMetricsBlock(value: unknown): DossierBlock<DossierMetrics> {
  if (value === null || value === undefined) {
    return { status: "empty" };
  }
  const row = asObject(value);
  if (!row) {
    return { status: "unexpected" };
  }
  try {
    const seriesRows = seriesFromMetrics(row);
    const monthRows = monthsFromMetrics(row);
    const months = (seriesRows.length > 0 ? seriesRows : monthRows).map(normalizeMonthPoint);
    const weeks: DossierWeekRow[] = [];
    const weekSource = monthRows.length > 0 ? monthRows : seriesRows;
    for (const monthRow of weekSource) {
      const month = normalizeMonthPoint(monthRow);
      weekListOf(monthRow).forEach((week, index) => {
        const weekRow = asObject(week);
        if (weekRow) {
          weeks.push(normalizeWeekRow(weekRow, month, index));
        }
      });
    }
    return {
      status: "ok",
      value: {
        months,
        weeks,
        hasCacRelative: months.some((month) => month.cacRelative !== null),
        hasRevenue: months.some((month) => month.revenue !== null),
      },
    };
  } catch {
    return { status: "unexpected" };
  }
}

function debateUrlFrom(recordUrl: string | null, debate: Row | null): string | null {
  const stored = safeHttpUrl(recordUrl);
  if (stored) {
    return stored;
  }
  if (!debate) {
    return null;
  }
  return (
    safeHttpUrl(debate.hilo_url) ??
    safeHttpUrl(debate.url_chat_claude) ??
    safeHttpUrl(debate.url_hilo) ??
    safeHttpUrl(debate.url_proyecto_claude) ??
    safeHttpUrl(debate.url_proyecto)
  );
}

export function normalizeDebateBlock(value: unknown, recordUrl: string | null = null): DossierBlock<DossierDebate> {
  if (value === null || value === undefined) {
    const url = safeHttpUrl(recordUrl);
    if (!url) {
      return { status: "empty" };
    }
    return {
      status: "ok",
      value: {
        interpretation: SIN_DATO_LABEL,
        bottlenecks: [],
        nextSteps: [],
        url,
      },
    };
  }
  const row = asObject(value);
  if (!row) {
    return { status: "unexpected" };
  }
  const bottlenecksRaw = row.cuellos_de_botella ?? row.cuellos;
  const bottlenecks: DossierBottleneck[] = [];
  if (bottlenecksRaw !== undefined && bottlenecksRaw !== null) {
    if (!Array.isArray(bottlenecksRaw)) {
      return { status: "unexpected" };
    }
    bottlenecksRaw.forEach((item, index) => {
      const bottleneck = asObject(item);
      if (!bottleneck) {
        bottlenecks.push({
          id: `cuello-${index + 1}`,
          title: displayDossierText(item),
          explanation: SIN_DATO_LABEL,
          priority: SIN_DATO_LABEL,
        });
        return;
      }
      bottlenecks.push({
        id: displayDossierText(bottleneck.id ?? `cuello-${index + 1}`),
        title: displayDossierText(bottleneck.titulo ?? bottleneck.title),
        explanation: displayDossierText(bottleneck.explicacion ?? bottleneck.explanation),
        priority: displayDossierText(bottleneck.prioridad ?? bottleneck.priority),
      });
    });
  }
  const nextSteps = asStringList(row.siguientes_pasos_claude ?? row.siguientes_pasos);
  if (nextSteps === null) {
    return { status: "unexpected" };
  }
  return {
    status: "ok",
    value: {
      interpretation: displayDossierText(row.interpretacion_global ?? row.interpretacion),
      bottlenecks,
      nextSteps,
      url: debateUrlFrom(recordUrl, row),
    },
  };
}

export function normalizeChecklistBlock(value: unknown): DossierBlock<readonly DossierChecklistItem[]> {
  if (value === null || value === undefined) {
    return { status: "empty" };
  }
  if (!Array.isArray(value)) {
    return { status: "unexpected" };
  }
  const items = value.map((item, index) => {
    const row = asObject(item);
    if (!row) {
      return {
        id: `accion-${index + 1}`,
        priority: SIN_DATO_LABEL,
        action: displayDossierText(item),
        deadline: SIN_DATO_LABEL,
        successMetric: SIN_DATO_LABEL,
        status: SIN_DATO_LABEL,
      };
    }
    return {
      id: displayDossierText(row.id ?? `accion-${index + 1}`),
      priority: displayDossierText(row.prioridad ?? row.priority),
      action: displayDossierText(row.accion ?? row.action),
      deadline: displayDossierText(row.plazo ?? row.deadline),
      successMetric: displayDossierText(row.metrica_exito ?? row.metrica),
      status: displayDossierText(row.estado ?? row.status),
    };
  });
  return { status: "ok", value: items };
}

export function normalizeIgMetaAuditBlock(value: unknown): DossierBlock<DossierIgMetaAudit> {
  if (value === null || value === undefined) {
    return { status: "empty" };
  }
  const row = asObject(value);
  if (!row) {
    return { status: "unexpected" };
  }
  const captures = asStringList(row.capturas_verificadas ?? row.capturas);
  if (captures === null) {
    return { status: "unexpected" };
  }
  return {
    status: "ok",
    value: {
      instagramSummary: displayDossierText(row.resumen_ig ?? row.instagram),
      metaAdsSummary: displayDossierText(row.resumen_meta_ads ?? row.meta_ads),
      libraryUrl: safeHttpUrl(row.enlace_biblioteca ?? row.library_url),
      verifiedCaptures: captures,
    },
  };
}

export function normalizeMissingDataBlock(value: unknown): DossierBlock<readonly string[]> {
  if (value === null || value === undefined) {
    return { status: "empty" };
  }
  const list = asStringList(value);
  if (list === null) {
    return { status: "unexpected" };
  }
  return { status: "ok", value: list };
}

function safeBlock<T>(factory: () => DossierBlock<T>): DossierBlock<T> {
  try {
    return factory();
  } catch {
    return { status: "unexpected" };
  }
}

export function resolveDebateUrl(recordUrl: string | null, debate: unknown): string | null {
  return debateUrlFrom(recordUrl, asObject(debate));
}

export function normalizeClientDossier(record: DossierRecord): ClientDossier {
  const goals = safeBlock(() => normalizeGoalsBlock(record.goals));
  const history = safeBlock(() => normalizeHistoryBlock(record.historyPillars));
  const metrics = safeBlock(() => normalizeMetricsBlock(record.metrics));
  const debate = safeBlock(() => normalizeDebateBlock(record.claudeDebate, record.claudeDebateUrl));
  const checklist = safeBlock(() => normalizeChecklistBlock(record.actionChecklist));
  const igMetaAudit = safeBlock(() => normalizeIgMetaAuditBlock(record.igMetaAudit));
  const missingData = safeBlock(() => normalizeMissingDataBlock(record.missingData));
  const proposalFromGoals = goals.status === "ok" ? goals.value.proposal : SIN_DATO_LABEL;

  return {
    clientId: record.clientId,
    schemaVersion: record.schemaVersion,
    generatedAt: record.generatedAt,
    portfolioStatus: displayDossierText(record.portfolioStatus),
    entryProposal: isMissingDossierValue(record.entryProposal)
      ? proposalFromGoals
      : displayDossierText(record.entryProposal),
    goals,
    history,
    metrics,
    debate,
    checklist,
    igMetaAudit,
    missingData,
    bookUrl: safeHttpUrl(record.bookUrl),
  };
}

export function dossierChartValues(months: readonly DossierMonthPoint[], key: keyof Pick<
  DossierMonthPoint,
  "inversion" | "followers" | "calls" | "sales" | "cacRelative" | "revenue"
>): readonly (number | null)[] {
  return months.map((month) => month[key]);
}

const MONTH_SHORT_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"] as const;

export function dossierChartLabels(months: readonly DossierMonthPoint[]): readonly string[] {
  return months.map((month) => {
    const match = /^(\d{4})-(\d{2})$/.exec(month.key);
    if (match) {
      const monthIndex = Number(match[2]) - 1;
      const short = MONTH_SHORT_ES[monthIndex] ?? match[2];
      return `${short} ${match[1].slice(2)}`;
    }
    return month.label.length > 10 ? `${month.label.slice(0, 10)}…` : month.label;
  });
}

export function dossierChartPartialFlags(months: readonly DossierMonthPoint[]): readonly boolean[] {
  return months.map((month) => month.partial);
}
