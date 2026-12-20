import type { AcquisitionSummary, CallFollowup, ZeroChatsLead } from "../../domain/adquisicion/entities";

export type AdquisicionSnapshot = {
  readonly summary: AcquisitionSummary;
  readonly zerochats: readonly ZeroChatsLead[];
  readonly calls: readonly CallFollowup[];
};
