import {
  KNOWLEDGE_CATEGORIES,
  KNOWLEDGE_STATUSES,
  type KnowledgeCategory,
  type KnowledgeResource,
  type KnowledgeStatus,
  type KnowledgeSummary,
} from "../../domain/conocimientos/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import { asBoolean, asNumber, asString, type MappingError } from "./mappers";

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

function asDateOnlyOrNull(value: unknown, field: string): Result<string | null, MappingError> {
  if (value === null || value === undefined || value === "") {
    return ok(null);
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return ok(value.slice(0, 10));
  }
  return err({ code: "mapping", message: `Campo de fecha inválido: ${field}` });
}

function asOptionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asStringArray(value: unknown, field: string): Result<readonly string[], MappingError> {
  if (value === null || value === undefined) {
    return ok([]);
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return err({ code: "mapping", message: `Lista de texto inválida: ${field}` });
  }
  return ok(value);
}

export function mapKnowledgeSummary(input: unknown): Result<KnowledgeSummary, MappingError> {
  const row = requireRow(input, "v_knowledge_summary");
  if (!row.ok) return row;
  const totalResources = asNumber(row.value.total_resources, "total_resources");
  const totalLibros = asNumber(row.value.total_libros, "total_libros");
  const totalInformes = asNumber(row.value.total_informes, "total_informes");
  const latestPublishedDate = asDateOnlyOrNull(row.value.latest_published_date, "latest_published_date");
  for (const result of [totalResources, totalLibros, totalInformes, latestPublishedDate]) {
    if (!result.ok) return result;
  }
  return ok({
    totalResources: (totalResources as { value: number }).value,
    totalLibros: (totalLibros as { value: number }).value,
    totalInformes: (totalInformes as { value: number }).value,
    latestPublishedDate: (latestPublishedDate as { value: string | null }).value,
  });
}

export function mapKnowledgeResource(input: unknown): Result<KnowledgeResource, MappingError> {
  const row = requireRow(input, "v_knowledge_resources");
  if (!row.ok) return row;
  const id = asString(row.value.id, "id");
  const externalKey = asString(row.value.external_key, "external_key");
  const category = asEnum(row.value.category, KNOWLEDGE_CATEGORIES, "category");
  const title = asString(row.value.title, "title");
  const url = asString(row.value.url, "url");
  const platform = asString(row.value.platform, "platform");
  const tags = asStringArray(row.value.tags, "tags");
  const publishedDate = asDateOnlyOrNull(row.value.published_date, "published_date");
  const isFeatured = asBoolean(row.value.is_featured, "is_featured");
  const status = asEnum(row.value.status, KNOWLEDGE_STATUSES, "status");
  const createdAt = asString(row.value.created_at, "created_at");
  const updatedAt = asString(row.value.updated_at, "updated_at");
  for (const result of [
    id,
    externalKey,
    category,
    title,
    url,
    platform,
    tags,
    publishedDate,
    isFeatured,
    status,
    createdAt,
    updatedAt,
  ]) {
    if (!result.ok) return result;
  }
  return ok({
    id: (id as { value: string }).value,
    externalKey: (externalKey as { value: string }).value,
    category: (category as { value: KnowledgeCategory }).value,
    subcategory: asOptionalText(row.value.subcategory),
    title: (title as { value: string }).value,
    authorOrSource: asOptionalText(row.value.author_or_source),
    summary: asOptionalText(row.value.summary),
    url: (url as { value: string }).value,
    platform: (platform as { value: string }).value,
    tags: (tags as { value: readonly string[] }).value,
    publishedDate: (publishedDate as { value: string | null }).value,
    isFeatured: (isFeatured as { value: boolean }).value,
    status: (status as { value: KnowledgeStatus }).value,
    createdAt: (createdAt as { value: string }).value,
    updatedAt: (updatedAt as { value: string }).value,
  });
}
