import type { AdquisicionRepository } from "../../application/adquisicion/ports";
import type { AdquisicionSnapshot } from "../../application/adquisicion/dtos";
import type { AppError } from "../../application/caja-ventas/dtos";
import type { CallFollowupStatus, ZeroChatsStatus } from "../../domain/adquisicion/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromMapping, fromPostgrest } from "./errors";
import { mapAcquisitionSummary, mapCallFollowup, mapZeroChatsLead } from "./adquisicionMappers";
import { firstRpcRow, mapMany } from "./mappers";

export class SupabaseAdquisicionRepository implements AdquisicionRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async load(): Promise<Result<AdquisicionSnapshot, AppError>> {
    const [summary, zerochats, calls] = await Promise.all([
      this.client.from("v_acquisition_summary").select("*").maybeSingle(),
      this.client.from("v_acquisition_zerochats").select("*"),
      this.client.from("v_acquisition_call_followups").select("*"),
    ]);

    const firstError = [summary, zerochats, calls].find((result) => result.error);
    if (firstError?.error) {
      return err(fromPostgrest(firstError.error.message, firstError.error.code));
    }

    const summaryRow = firstRpcRow(summary.data);
    if (!summaryRow) {
      return err({ code: "not_found", message: "No hay resumen de adquisición en Supabase." });
    }
    const mappedSummary = mapAcquisitionSummary(summaryRow);
    if (!mappedSummary.ok) {
      return err(fromMapping(mappedSummary.error));
    }
    const mappedLeads = mapMany(zerochats.data ?? [], mapZeroChatsLead, "v_acquisition_zerochats");
    if (!mappedLeads.ok) {
      return err(fromMapping(mappedLeads.error));
    }
    const mappedCalls = mapMany(calls.data ?? [], mapCallFollowup, "v_acquisition_call_followups");
    if (!mappedCalls.ok) {
      return err(fromMapping(mappedCalls.error));
    }

    return ok({
      summary: mappedSummary.value,
      zerochats: mappedLeads.value,
      calls: mappedCalls.value,
    });
  }

  async updateZeroChatsStatus(id: string, status: ZeroChatsStatus): Promise<Result<ZeroChatsStatus, AppError>> {
    const { data, error } = await this.client
      .from("acquisition_zerochats_followups")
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
        message: "No se pudo actualizar el estado del lead. Revisa el rol o recarga la lista.",
      });
    }
    return ok(status);
  }

  async updateCallFollowupStatus(
    id: string,
    status: CallFollowupStatus,
  ): Promise<Result<CallFollowupStatus, AppError>> {
    const { data, error } = await this.client
      .from("acquisition_call_followups")
      .update({ followup_status: status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id, followup_status")
      .maybeSingle();
    if (error) {
      return err(fromPostgrest(error.message, error.code));
    }
    if (!data) {
      return err({
        code: "unauthorized",
        message: "No se pudo actualizar el seguimiento de la llamada. Revisa el rol o recarga la lista.",
      });
    }
    return ok(status);
  }
}
