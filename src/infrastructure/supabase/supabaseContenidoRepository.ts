import type { ContenidoRepository } from "../../application/contenido/ports";
import type { ContenidoSnapshot } from "../../application/contenido/dtos";
import type { AppError } from "../../application/caja-ventas/dtos";
import type { BotCreationStatus, FathomIdeaStatus } from "../../domain/contenido/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromMapping, fromPostgrest } from "./errors";
import {
  mapContentBotCreation,
  mapContentCalendarItem,
  mapContentCalendarSummary,
  mapContentFathomIdea,
  mapContentIgWinner,
} from "./contenidoMappers";
import { firstRpcRow, mapMany } from "./mappers";

export class SupabaseContenidoRepository implements ContenidoRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async load(): Promise<Result<ContenidoSnapshot, AppError>> {
    const [summary, calendarItems, igWinners, botCreations, fathomIdeas] = await Promise.all([
      this.client.from("v_content_calendar_summary").select("*").maybeSingle(),
      this.client.from("v_content_calendar_items").select("*"),
      this.client.from("v_content_ig_winners").select("*"),
      this.client.from("v_content_bot_creations").select("*"),
      this.client.from("v_content_fathom_ideas").select("*"),
    ]);

    const firstError = [summary, calendarItems, igWinners, botCreations, fathomIdeas].find((result) => result.error);
    if (firstError?.error) {
      return err(fromPostgrest(firstError.error.message, firstError.error.code));
    }

    const summaryRow = firstRpcRow(summary.data);
    if (!summaryRow) {
      return err({ code: "not_found", message: "No hay resumen de calendario de contenido en Supabase." });
    }
    const mappedSummary = mapContentCalendarSummary(summaryRow);
    if (!mappedSummary.ok) {
      return err(fromMapping(mappedSummary.error));
    }
    const mappedItems = mapMany(calendarItems.data ?? [], mapContentCalendarItem, "v_content_calendar_items");
    if (!mappedItems.ok) {
      return err(fromMapping(mappedItems.error));
    }
    const mappedWinners = mapMany(igWinners.data ?? [], mapContentIgWinner, "v_content_ig_winners");
    if (!mappedWinners.ok) {
      return err(fromMapping(mappedWinners.error));
    }
    const mappedCreations = mapMany(botCreations.data ?? [], mapContentBotCreation, "v_content_bot_creations");
    if (!mappedCreations.ok) {
      return err(fromMapping(mappedCreations.error));
    }
    const mappedIdeas = mapMany(fathomIdeas.data ?? [], mapContentFathomIdea, "v_content_fathom_ideas");
    if (!mappedIdeas.ok) {
      return err(fromMapping(mappedIdeas.error));
    }

    return ok({
      summary: mappedSummary.value,
      calendarItems: mappedItems.value,
      igWinners: mappedWinners.value,
      botCreations: mappedCreations.value,
      fathomIdeas: mappedIdeas.value,
    });
  }

  async updateBotCreationStatus(
    id: string,
    status: BotCreationStatus,
  ): Promise<Result<BotCreationStatus, AppError>> {
    const { data, error } = await this.client
      .from("content_bot_creations")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id, status")
      .maybeSingle();
    if (error) {
      return err(fromPostgrest(error.message, error.code));
    }
    if (!data) {
      return err({
        code: "unauthorized",
        message: "No se pudo actualizar el estado de la creación. Revisa el rol o recarga la lista.",
      });
    }
    return ok(status);
  }

  async updateFathomIdeaStatus(
    id: string,
    status: FathomIdeaStatus,
  ): Promise<Result<FathomIdeaStatus, AppError>> {
    const { data, error } = await this.client
      .from("content_fathom_ideas")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id, status")
      .maybeSingle();
    if (error) {
      return err(fromPostgrest(error.message, error.code));
    }
    if (!data) {
      return err({
        code: "unauthorized",
        message: "No se pudo actualizar el estado de la idea. Revisa el rol o recarga la lista.",
      });
    }
    return ok(status);
  }
}
