import type { KnowledgeResource, KnowledgeSummary } from "../../domain/conocimientos/entities";

export type ConocimientosSnapshot = {
  readonly summary: KnowledgeSummary;
  readonly resources: readonly KnowledgeResource[];
};
