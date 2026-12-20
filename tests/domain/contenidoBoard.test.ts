import { describe, expect, it } from "vitest";
import {
  DEFAULT_BOT_CREATION_FILTERS,
  DEFAULT_FATHOM_IDEA_FILTERS,
  type ContentBotCreation,
  type ContentFathomIdea,
  type ContentIgWinner,
} from "../../src/domain/contenido/entities";
import { filterBotCreations, filterFathomIdeas, filterIgWinners } from "../../src/domain/contenido/filters";
import {
  validateBotCreationTransition,
  validateFathomIdeaTransition,
} from "../../src/domain/contenido/status";
import { rankIgWinners } from "../../src/domain/contenido/winners";
import { updateBotCreationStatus, updateFathomIdeaStatus } from "../../src/application/contenido/updateContenidoStatus";
import type { ContenidoRepository } from "../../src/application/contenido/ports";
import type { ContenidoSnapshot } from "../../src/application/contenido/dtos";
import { ok } from "../../src/domain/shared/Result";

function winner(overrides: Partial<ContentIgWinner> & Pick<ContentIgWinner, "id" | "saves" | "shares">): ContentIgWinner {
  return {
    contentType: "reel",
    externalId: overrides.id,
    publishedAt: "2026-12-10T10:00:00.000Z",
    caption: overrides.id,
    permalink: null,
    thumbnailUrl: null,
    coreInteractions: overrides.saves + overrides.shares,
    comments: 4,
    likes: 100,
    reach: 1000,
    impressions: 1200,
    engagementRate: 0.1,
    coreScore: 1,
    source: "metricool",
    syncedAt: "2026-12-20T22:00:00.000Z",
    ...overrides,
  };
}

const creations: ContentBotCreation[] = [
  {
    id: "b1",
    externalKey: "con-73",
    title: "CON-73",
    creationType: "video_editado",
    sourceBot: "CONTENIDO",
    createdDate: "2026-12-15",
    status: "listo_revision",
    assetUrl: "https://drive.example/con-73",
    summary: "Clip de consejo",
    createdAt: "2026-12-15T10:00:00.000Z",
    updatedAt: "2026-12-15T10:00:00.000Z",
  },
  {
    id: "b2",
    externalKey: "carrusel-1",
    title: "Carrusel testimonio",
    creationType: "carrusel",
    sourceBot: "Carruseles",
    createdDate: "2026-12-18",
    status: "publicado",
    assetUrl: null,
    summary: null,
    createdAt: "2026-12-18T10:00:00.000Z",
    updatedAt: "2026-12-18T10:00:00.000Z",
  },
];

const ideas: ContentFathomIdea[] = [
  {
    id: "i1",
    externalKey: "idea-1",
    ideaTitle: "Subiste 3 vídeos",
    hook: "Compararte con cuentas gigantes",
    suggestedFormat: "reel",
    frustrationSummary: "Nadie comentó",
    verbatimQuote: "esto no le interesa a nadie",
    sourceType: "nexus_closer",
    closerName: "Rubén Chumillas",
    leadOrClientName: "Nacho López",
    callDate: "2026-12-11",
    fathomUrl: "https://fathom.video/calls/1",
    nexusOpportunityId: "opp-1",
    status: "nueva",
    createdAt: "2026-12-11T10:00:00.000Z",
    updatedAt: "2026-12-11T10:00:00.000Z",
  },
  {
    id: "i2",
    externalKey: "idea-2",
    ideaTitle: "Otro máster más",
    hook: "Síndrome del impostor",
    suggestedFormat: "carrusel",
    frustrationSummary: "Sigue formándose",
    verbatimQuote: null,
    sourceType: "fathom_alex",
    closerName: "Alex Garlo",
    leadOrClientName: "Laura Cepeda",
    callDate: "2026-12-11",
    fathomUrl: "https://fathom.video/calls/2",
    nexusOpportunityId: null,
    status: "en_guion",
    createdAt: "2026-12-11T11:00:00.000Z",
    updatedAt: "2026-12-11T11:00:00.000Z",
  },
];

describe("ganadores IG", () => {
  it("ordena priorizando guardados + compartidos", () => {
    const ranked = rankIgWinners([
      winner({ id: "likes-alto", saves: 10, shares: 2, likes: 9000 }),
      winner({ id: "core-alto", saves: 40, shares: 30, likes: 12 }),
      winner({ id: "empate-saves", saves: 50, shares: 20, likes: 1 }),
    ]);
    expect(ranked.map((row) => row.id)).toEqual(["empate-saves", "core-alto", "likes-alto"]);
  });

  it("filtra reels y carruseles sin alterar el ranking relativo", () => {
    const rows = [
      winner({ id: "reel-1", contentType: "reel", saves: 8, shares: 8 }),
      winner({ id: "carrusel-1", contentType: "carrusel", saves: 20, shares: 20 }),
    ];
    expect(filterIgWinners(rows, "carrusel").map((row) => row.id)).toEqual(["carrusel-1"]);
    expect(rankIgWinners(filterIgWinners(rows, "all")).map((row) => row.id)).toEqual(["carrusel-1", "reel-1"]);
  });
});

describe("creaciones e ideas de contenido", () => {
  it("filtra creaciones por bot, tipo y estado", () => {
    expect(
      filterBotCreations(creations, { ...DEFAULT_BOT_CREATION_FILTERS, sourceBot: "CONTENIDO" }).map((row) => row.id),
    ).toEqual(["b1"]);
    expect(
      filterBotCreations(creations, { ...DEFAULT_BOT_CREATION_FILTERS, status: "publicado" }).map((row) => row.id),
    ).toEqual(["b2"]);
  });

  it("filtra ideas por origen, formato y estado", () => {
    expect(
      filterFathomIdeas(ideas, { ...DEFAULT_FATHOM_IDEA_FILTERS, sourceType: "fathom_alex" }).map((row) => row.id),
    ).toEqual(["i2"]);
    expect(
      filterFathomIdeas(ideas, { ...DEFAULT_FATHOM_IDEA_FILTERS, suggestedFormat: "reel", status: "nueva" }).map(
        (row) => row.id,
      ),
    ).toEqual(["i1"]);
  });

  it("acepta cambios de estado válidos y rechaza valores desconocidos", () => {
    expect(validateBotCreationTransition("listo_revision", "aprobado")).toEqual({ ok: true, value: "aprobado" });
    expect(validateFathomIdeaTransition("nueva", "en_guion")).toEqual({ ok: true, value: "en_guion" });
    expect(validateBotCreationTransition("listo_revision", "inventado").ok).toBe(false);
    expect(validateFathomIdeaTransition("nueva", "publicado").ok).toBe(false);
  });

  it("persiste el cambio de estado a través del repositorio", async () => {
    const calls: string[] = [];
    const repository: ContenidoRepository = {
      async load() {
        return ok({} as ContenidoSnapshot);
      },
      async updateBotCreationStatus(id, status) {
        calls.push(`bot:${id}:${status}`);
        return ok(status);
      },
      async updateFathomIdeaStatus(id, status) {
        calls.push(`idea:${id}:${status}`);
        return ok(status);
      },
    };

    await expect(
      updateBotCreationStatus(repository, { id: "b1", from: "listo_revision", to: "aprobado" }),
    ).resolves.toEqual({ ok: true, value: "aprobado" });
    await expect(
      updateFathomIdeaStatus(repository, { id: "i1", from: "nueva", to: "grabada" }),
    ).resolves.toEqual({ ok: true, value: "grabada" });
    expect(calls).toEqual(["bot:b1:aprobado", "idea:i1:grabada"]);
  });
});
