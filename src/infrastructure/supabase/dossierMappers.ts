import {
  normalizeClientDossier,
  type ClientDossier,
  type DossierRecord,
} from "../../domain/entrega/dossier";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { MappingError } from "./mappers";

type Row = Record<string, unknown>;

function asTextOrNull(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

export function isMissingDossierTableError(code: string | undefined, message: string | undefined): boolean {
  const text = `${code ?? ""} ${message ?? ""}`.toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    text.includes("delivery_client_dossiers") &&
      (text.includes("does not exist") ||
        text.includes("could not find the table") ||
        text.includes("schema cache") ||
        text.includes("no existe"))
  );
}

export function mapDossierRecord(input: unknown): Result<DossierRecord, MappingError> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return err({ code: "mapping", message: "Fila inválida en delivery_client_dossiers" });
  }
  const row = input as Row;
  const clientId = asTextOrNull(row.client_id);
  if (!clientId) {
    return err({ code: "mapping", message: "Falta client_id en el expediente" });
  }
  return ok({
    clientId,
    schemaVersion: asTextOrNull(row.schema_version),
    generatedAt: asTextOrNull(row.generated_at),
    portfolioStatus: asTextOrNull(row.portfolio_status),
    entryProposal: asTextOrNull(row.entry_proposal),
    goals: row.goals ?? null,
    historyPillars: row.history_pillars ?? null,
    metrics: row.metrics ?? null,
    claudeDebate: row.claude_debate ?? null,
    actionChecklist: row.action_checklist ?? null,
    igMetaAudit: row.ig_meta_audit ?? null,
    missingData: row.missing_data ?? null,
    claudeDebateUrl: asTextOrNull(row.claude_debate_url),
    bookUrl: asTextOrNull(row.book_url),
  });
}

export function mapClientDossier(input: unknown): Result<ClientDossier, MappingError> {
  const record = mapDossierRecord(input);
  if (!record.ok) {
    return record;
  }
  try {
    return ok(normalizeClientDossier(record.value));
  } catch {
    return err({ code: "mapping", message: "No se pudo leer el expediente del cliente." });
  }
}
