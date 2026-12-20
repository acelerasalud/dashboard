import { err, ok, type Result } from "../shared/Result";
import {
  KNOWLEDGE_CATEGORIES,
  type KnowledgeCategory,
  type NewKnowledgeResourceInput,
} from "./entities";

export type KnowledgeDraft = {
  readonly title: string;
  readonly category: string;
  readonly url: string;
  readonly platform: string;
  readonly authorOrSource: string;
  readonly subcategory: string;
  readonly publishedDate: string;
  readonly summary: string;
};

export type KnowledgeValidationError = {
  readonly code: "mapping";
  readonly message: string;
};

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function isHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function inferKnowledgePlatform(url: string): string {
  const trimmed = url.trim();
  if (!isHttpUrl(trimmed)) {
    return "web";
  }
  const parsed = new URL(trimmed);
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  if (host === "notion.so" || host.endsWith(".notion.so") || host === "notion.site" || host.endsWith(".notion.site") || host === "app.notion.com") {
    return "notion";
  }
  if (host === "cursor.com" && path.startsWith("/canvas")) {
    return "canvas";
  }
  if (host === "drive.google.com") {
    return "drive";
  }
  if (host === "docs.google.com") {
    return "docs";
  }
  return "web";
}

export function slugifyKnowledgeTitle(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "recurso";
}

export function buildKnowledgeExternalKey(platform: string, title: string, now = Date.now()): string {
  const safePlatform = platform.trim().toLowerCase() || "web";
  return `${safePlatform}:${slugifyKnowledgeTitle(title)}-${now.toString(36)}`;
}

function isKnowledgeCategory(value: string): value is KnowledgeCategory {
  return (KNOWLEDGE_CATEGORIES as readonly string[]).includes(value);
}

export function validateKnowledgeDraft(draft: KnowledgeDraft): Result<NewKnowledgeResourceInput, KnowledgeValidationError> {
  const title = draft.title.trim();
  if (!title) {
    return err({ code: "mapping", message: "El título es obligatorio." });
  }
  if (!isKnowledgeCategory(draft.category)) {
    return err({ code: "mapping", message: "Elige la categoría Libro o Informe." });
  }
  const url = draft.url.trim();
  if (!isHttpUrl(url)) {
    return err({ code: "mapping", message: "La URL debe empezar por http:// o https://." });
  }
  const platform = draft.platform.trim().toLowerCase() || inferKnowledgePlatform(url);
  if (!platform) {
    return err({ code: "mapping", message: "Indica la plataforma del enlace." });
  }
  const publishedDate = blankToNull(draft.publishedDate);
  if (publishedDate && !/^\d{4}-\d{2}-\d{2}$/.test(publishedDate)) {
    return err({ code: "mapping", message: "La fecha debe tener el formato AAAA-MM-DD." });
  }

  return ok({
    title,
    category: draft.category,
    url,
    platform,
    authorOrSource: blankToNull(draft.authorOrSource),
    subcategory: blankToNull(draft.subcategory),
    publishedDate,
    summary: blankToNull(draft.summary),
    externalKey: buildKnowledgeExternalKey(platform, title),
  });
}
