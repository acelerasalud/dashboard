import type { ConocimientosRepository } from "../../application/conocimientos/ports";
import type { ConocimientosSnapshot } from "../../application/conocimientos/dtos";
import type { AppError } from "../../application/caja-ventas/dtos";
import type { KnowledgeResource, NewKnowledgeResourceInput } from "../../domain/conocimientos/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromMapping, fromPostgrest } from "./errors";
import { mapKnowledgeResource, mapKnowledgeSummary } from "./conocimientosMappers";
import { firstRpcRow, mapMany } from "./mappers";

export class SupabaseConocimientosRepository implements ConocimientosRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async load(): Promise<Result<ConocimientosSnapshot, AppError>> {
    const [summary, resources] = await Promise.all([
      this.client.from("v_knowledge_summary").select("*").maybeSingle(),
      this.client.from("v_knowledge_resources").select("*"),
    ]);

    const firstError = [summary, resources].find((result) => result.error);
    if (firstError?.error) {
      return err(fromPostgrest(firstError.error.message, firstError.error.code));
    }

    const summaryRow = firstRpcRow(summary.data);
    if (!summaryRow) {
      return err({ code: "not_found", message: "No hay resumen de conocimientos en Supabase." });
    }
    const mappedSummary = mapKnowledgeSummary(summaryRow);
    if (!mappedSummary.ok) {
      return err(fromMapping(mappedSummary.error));
    }
    const mappedResources = mapMany(resources.data ?? [], mapKnowledgeResource, "v_knowledge_resources");
    if (!mappedResources.ok) {
      return err(fromMapping(mappedResources.error));
    }

    return ok({
      summary: mappedSummary.value,
      resources: mappedResources.value,
    });
  }

  async insert(input: NewKnowledgeResourceInput): Promise<Result<KnowledgeResource, AppError>> {
    const { data, error } = await this.client
      .from("knowledge_resources")
      .insert({
        external_key: input.externalKey,
        category: input.category,
        subcategory: input.subcategory,
        title: input.title,
        author_or_source: input.authorOrSource,
        summary: input.summary,
        url: input.url,
        platform: input.platform,
        tags: [],
        published_date: input.publishedDate,
        is_featured: false,
        status: "activo",
      })
      .select("*")
      .maybeSingle();

    if (error) {
      if (error.code === "23505") {
        return err({
          code: "mapping",
          message: "Ya existe un recurso con esa clave. Cambia el título o la URL e inténtalo de nuevo.",
        });
      }
      return err(fromPostgrest(error.message, error.code));
    }
    if (!data) {
      return err({
        code: "unauthorized",
        message: "No se pudo añadir el enlace. Revisa el rol o recarga la lista.",
      });
    }
    const mapped = mapKnowledgeResource(data);
    if (!mapped.ok) {
      return err(fromMapping(mapped.error));
    }
    return ok(mapped.value);
  }

  async archive(id: string): Promise<Result<string, AppError>> {
    const { data, error } = await this.client
      .from("knowledge_resources")
      .update({ status: "archivado", updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id, status")
      .maybeSingle();
    if (error) {
      return err(fromPostgrest(error.message, error.code));
    }
    if (!data) {
      return err({
        code: "unauthorized",
        message: "No se pudo archivar el enlace. Revisa el rol o recarga la lista.",
      });
    }
    return ok(id);
  }
}
