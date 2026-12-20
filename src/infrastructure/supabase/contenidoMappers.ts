import {
  BOT_CREATION_STATUSES,
  BOT_CREATION_TYPES,
  CALENDAR_STATUSES,
  CONTENT_TYPES,
  FATHOM_IDEA_FORMATS,
  FATHOM_IDEA_SOURCES,
  FATHOM_IDEA_STATUSES,
  SOURCE_BOTS,
  type BotCreationStatus,
  type BotCreationType,
  type CalendarStatus,
  type ContentBotCreation,
  type ContentCalendarItem,
  type ContentCalendarSummary,
  type ContentFathomIdea,
  type ContentIgWinner,
  type ContentType,
  type FathomIdeaFormat,
  type FathomIdeaSource,
  type FathomIdeaStatus,
  type SourceBot,
} from "../../domain/contenido/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import {
  asBoolean,
  asNumber,
  asNumberOrNull,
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

function asDateOnly(value: unknown, field: string): Result<string, MappingError> {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return ok(value.slice(0, 10));
  }
  return err({ code: "mapping", message: `Campo de fecha inválido: ${field}` });
}

function asDateOnlyOrNull(value: unknown, field: string): Result<string | null, MappingError> {
  if (value === null || value === undefined || value === "") {
    return ok(null);
  }
  return asDateOnly(value, field);
}

function asIsoOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function asCountMap(value: unknown, field: string): Result<Readonly<Record<string, number>>, MappingError> {
  if (value === null || value === undefined) {
    return ok({});
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return err({ code: "mapping", message: `Mapa de recuentos inválido: ${field}` });
  }
  const mapped: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const parsed = asNumber(raw, `${field}.${key}`);
    if (!parsed.ok) return parsed;
    mapped[key] = parsed.value;
  }
  return ok(mapped);
}

export function mapContentCalendarSummary(input: unknown): Result<ContentCalendarSummary, MappingError> {
  const row = requireRow(input, "v_content_calendar_summary");
  if (!row.ok) return row;
  const referenceDate = asDateOnly(row.value.reference_date, "reference_date");
  const countsByType = asCountMap(row.value.counts_by_type, "counts_by_type");
  const countsByStatus = asCountMap(row.value.counts_by_status, "counts_by_status");
  const continuousCoverageUntil = asDateOnlyOrNull(row.value.continuous_coverage_until, "continuous_coverage_until");
  const firstMissingReelDate = asDateOnlyOrNull(row.value.first_missing_reel_date, "first_missing_reel_date");
  const lastReadyReelDate = asDateOnlyOrNull(row.value.last_ready_reel_date, "last_ready_reel_date");
  const daysUntilFirstGap = asNumberOrNull(row.value.days_until_first_gap, "days_until_first_gap");
  const fields = [
    "total_items_loaded",
    "upcoming_items_total",
    "future_reels_total",
    "future_reels_ready",
    "future_reels_scheduled",
    "future_reels_in_editor",
    "future_reels_missing",
    "carousels_pending_review",
    "upcoming_stories_total",
    "continuous_days_covered",
    "reels_to_record_next_30d",
  ] as const;
  const numbers: Record<(typeof fields)[number], number> = {} as Record<(typeof fields)[number], number>;
  for (const field of fields) {
    const parsed = asNumber(row.value[field], field);
    if (!parsed.ok) return parsed;
    numbers[field] = parsed.value;
  }
  for (const result of [
    referenceDate,
    countsByType,
    countsByStatus,
    continuousCoverageUntil,
    firstMissingReelDate,
    lastReadyReelDate,
    daysUntilFirstGap,
  ]) {
    if (!result.ok) return result;
  }
  return ok({
    referenceDate: (referenceDate as { value: string }).value,
    totalItemsLoaded: numbers.total_items_loaded,
    upcomingItemsTotal: numbers.upcoming_items_total,
    futureReelsTotal: numbers.future_reels_total,
    futureReelsReady: numbers.future_reels_ready,
    futureReelsScheduled: numbers.future_reels_scheduled,
    futureReelsInEditor: numbers.future_reels_in_editor,
    futureReelsMissing: numbers.future_reels_missing,
    carouselsPendingReview: numbers.carousels_pending_review,
    upcomingStoriesTotal: numbers.upcoming_stories_total,
    continuousCoverageUntil: (continuousCoverageUntil as { value: string | null }).value,
    continuousDaysCovered: numbers.continuous_days_covered,
    firstMissingReelDate: (firstMissingReelDate as { value: string | null }).value,
    daysUntilFirstGap: (daysUntilFirstGap as { value: number | null }).value,
    lastReadyReelDate: (lastReadyReelDate as { value: string | null }).value,
    reelsToRecordNext30d: numbers.reels_to_record_next_30d,
    countsByType: (countsByType as { value: Readonly<Record<string, number>> }).value,
    countsByStatus: (countsByStatus as { value: Readonly<Record<string, number>> }).value,
    lastSyncedAt: asIsoOrNull(row.value.last_synced_at),
  });
}

export function mapContentCalendarItem(input: unknown): Result<ContentCalendarItem, MappingError> {
  const row = requireRow(input, "v_content_calendar_items");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const notionPageId = asString(row.value.notion_page_id, "notion_page_id");
  const title = asString(row.value.title, "title");
  const contentType = asEnum(row.value.content_type, CONTENT_TYPES, "content_type");
  const status = asEnum(row.value.status, CALENDAR_STATUSES, "status");
  const plannedDate = asDateOnlyOrNull(row.value.planned_date, "planned_date");
  const hasEditedVideo = asBoolean(row.value.has_edited_video, "has_edited_video");
  const hasCover = asBoolean(row.value.has_cover, "has_cover");
  for (const result of [id, notionPageId, title, contentType, status, plannedDate, hasEditedVideo, hasCover]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    notionPageId: (notionPageId as { value: string }).value,
    title: (title as { value: string }).value,
    contentType: (contentType as { value: ContentType }).value,
    status: (status as { value: CalendarStatus }).value,
    notionStatusRaw: asStringOrNull(row.value.notion_status_raw),
    plannedDate: (plannedDate as { value: string | null }).value,
    notionUrl: asStringOrNull(row.value.notion_url),
    hasEditedVideo: (hasEditedVideo as { value: boolean }).value,
    hasCover: (hasCover as { value: boolean }).value,
    videoUrl: asStringOrNull(row.value.video_url),
    coverUrl: asStringOrNull(row.value.cover_url),
    instagramUrl: asStringOrNull(row.value.instagram_url),
    notes: asStringOrNull(row.value.notes),
    syncedAt: asIsoOrNull(row.value.synced_at),
  });
}

export function mapContentIgWinner(input: unknown): Result<ContentIgWinner, MappingError> {
  const row = requireRow(input, "v_content_ig_winners");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const contentType = asEnum(row.value.content_type, CONTENT_TYPES, "content_type");
  const externalId = asString(row.value.external_id, "external_id");
  const saves = asNumber(row.value.saves, "saves");
  const shares = asNumber(row.value.shares, "shares");
  const comments = asNumber(row.value.comments, "comments");
  const likes = asNumber(row.value.likes, "likes");
  const coreInteractions = asNumberOrNull(row.value.core_interactions, "core_interactions");
  const reach = asNumberOrNull(row.value.reach, "reach");
  const impressions = asNumberOrNull(row.value.impressions, "impressions");
  const engagementRate = asNumberOrNull(row.value.engagement_rate, "engagement_rate");
  const coreScore = asNumberOrNull(row.value.core_score, "core_score");
  for (const result of [id, contentType, externalId, saves, shares, comments, likes, coreInteractions, reach, impressions, engagementRate, coreScore]) {
    if (!result.ok) return result;
  }
  const savesValue = (saves as { value: number }).value;
  const sharesValue = (shares as { value: number }).value;
  return ok({
    id: (id as { value: string }).value,
    contentType: (contentType as { value: ContentType }).value,
    externalId: (externalId as { value: string }).value,
    publishedAt: asIsoOrNull(row.value.published_at),
    caption: asStringOrNull(row.value.caption),
    permalink: asStringOrNull(row.value.permalink),
    thumbnailUrl: asStringOrNull(row.value.thumbnail_url),
    saves: savesValue,
    shares: sharesValue,
    coreInteractions: (coreInteractions as { value: number | null }).value ?? savesValue + sharesValue,
    comments: (comments as { value: number }).value,
    likes: (likes as { value: number }).value,
    reach: (reach as { value: number | null }).value,
    impressions: (impressions as { value: number | null }).value,
    engagementRate: (engagementRate as { value: number | null }).value,
    coreScore: (coreScore as { value: number | null }).value,
    source: asStringOrNull(row.value.source),
    syncedAt: asIsoOrNull(row.value.synced_at),
  });
}

export function mapContentBotCreation(input: unknown): Result<ContentBotCreation, MappingError> {
  const row = requireRow(input, "v_content_bot_creations");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const externalKey = asString(row.value.external_key, "external_key");
  const title = asString(row.value.title, "title");
  const creationType = asEnum(row.value.creation_type, BOT_CREATION_TYPES, "creation_type");
  const sourceBot = asEnum(row.value.source_bot, SOURCE_BOTS, "source_bot");
  const createdDate = asDateOnly(row.value.created_date, "created_date");
  const status = asEnum(row.value.status, BOT_CREATION_STATUSES, "status");
  const createdAt = asString(row.value.created_at, "created_at");
  const updatedAt = asString(row.value.updated_at, "updated_at");
  for (const result of [id, externalKey, title, creationType, sourceBot, createdDate, status, createdAt, updatedAt]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    externalKey: (externalKey as { value: string }).value,
    title: (title as { value: string }).value,
    creationType: (creationType as { value: BotCreationType }).value,
    sourceBot: (sourceBot as { value: SourceBot }).value,
    createdDate: (createdDate as { value: string }).value,
    status: (status as { value: BotCreationStatus }).value,
    assetUrl: asStringOrNull(row.value.asset_url),
    summary: asStringOrNull(row.value.summary),
    createdAt: (createdAt as { value: string }).value,
    updatedAt: (updatedAt as { value: string }).value,
  });
}

export function mapContentFathomIdea(input: unknown): Result<ContentFathomIdea, MappingError> {
  const row = requireRow(input, "v_content_fathom_ideas");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const externalKey = asString(row.value.external_key, "external_key");
  const ideaTitle = asString(row.value.idea_title, "idea_title");
  const hook = asString(row.value.hook, "hook");
  const suggestedFormat = asEnum(row.value.suggested_format, FATHOM_IDEA_FORMATS, "suggested_format");
  const frustrationSummary = asString(row.value.frustration_summary, "frustration_summary");
  const sourceType = asEnum(row.value.source_type, FATHOM_IDEA_SOURCES, "source_type");
  const status = asEnum(row.value.status, FATHOM_IDEA_STATUSES, "status");
  const callDate = asDateOnlyOrNull(row.value.call_date, "call_date");
  const createdAt = asString(row.value.created_at, "created_at");
  const updatedAt = asString(row.value.updated_at, "updated_at");
  for (const result of [id, externalKey, ideaTitle, hook, suggestedFormat, frustrationSummary, sourceType, status, callDate, createdAt, updatedAt]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    externalKey: (externalKey as { value: string }).value,
    ideaTitle: (ideaTitle as { value: string }).value,
    hook: (hook as { value: string }).value,
    suggestedFormat: (suggestedFormat as { value: FathomIdeaFormat }).value,
    frustrationSummary: (frustrationSummary as { value: string }).value,
    verbatimQuote: asStringOrNull(row.value.verbatim_quote),
    sourceType: (sourceType as { value: FathomIdeaSource }).value,
    closerName: asStringOrNull(row.value.closer_name),
    leadOrClientName: asStringOrNull(row.value.lead_or_client_name),
    callDate: (callDate as { value: string | null }).value,
    fathomUrl: asStringOrNull(row.value.fathom_url),
    nexusOpportunityId: asStringOrNull(row.value.nexus_opportunity_id),
    status: (status as { value: FathomIdeaStatus }).value,
    createdAt: (createdAt as { value: string }).value,
    updatedAt: (updatedAt as { value: string }).value,
  });
}
