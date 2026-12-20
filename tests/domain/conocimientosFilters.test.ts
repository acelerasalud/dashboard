import { describe, expect, it } from "vitest";
import {
  DEFAULT_KNOWLEDGE_FILTERS,
  type KnowledgeResource,
} from "../../src/domain/conocimientos/entities";
import {
  countKnowledgeByCategory,
  filterKnowledgeResources,
  uniqueKnowledgePlatforms,
  uniqueKnowledgeSubcategories,
} from "../../src/domain/conocimientos/filters";

function resource(
  overrides: Partial<KnowledgeResource> & Pick<KnowledgeResource, "id" | "title" | "category">,
): KnowledgeResource {
  return {
    externalKey: overrides.id,
    subcategory: null,
    authorOrSource: null,
    summary: null,
    url: `https://example.com/${overrides.id}`,
    platform: "web",
    tags: [],
    publishedDate: "2026-12-10",
    isFeatured: false,
    status: "activo",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    ...overrides,
  };
}

const resources: KnowledgeResource[] = [
  resource({
    id: "libro-1",
    title: "Buy Back Your Time — Dan Martell",
    category: "libro",
    authorOrSource: "Dan Martell",
    platform: "notion",
    subcategory: "curso_libro",
    tags: ["libro"],
    isFeatured: true,
    publishedDate: "2026-12-07",
  }),
  resource({
    id: "informe-1",
    title: "INFORME de cartera y mentoras · 14–20 dic 2026",
    category: "informe",
    authorOrSource: "@Informes",
    platform: "canvas",
    subcategory: "informe_semanal",
    tags: ["informe_semanal"],
    publishedDate: "2026-12-20",
    summary: "Cierre semanal de cartera",
  }),
  resource({
    id: "informe-2",
    title: "Manuales EVO (carpeta)",
    category: "informe",
    authorOrSource: "Manuales EVO · Google Drive",
    platform: "drive",
    subcategory: "manual_evo",
    tags: ["manual_evo"],
    publishedDate: null,
    isFeatured: true,
  }),
];

describe("conocimientos filters", () => {
  it("filtra Libros e Informes y cuenta cada categoría", () => {
    expect(countKnowledgeByCategory(resources)).toEqual({ all: 3, libro: 1, informe: 2 });
    expect(
      filterKnowledgeResources(resources, { ...DEFAULT_KNOWLEDGE_FILTERS, category: "libro" }).map((row) => row.id),
    ).toEqual(["libro-1"]);
    expect(
      filterKnowledgeResources(resources, { ...DEFAULT_KNOWLEDGE_FILTERS, category: "informe" }).map((row) => row.id),
    ).toEqual(["informe-2", "informe-1"]);
  });

  it("busca por título, autor, resumen y etiquetas sin distinguir tildes", () => {
    expect(
      filterKnowledgeResources(resources, { ...DEFAULT_KNOWLEDGE_FILTERS, query: "martell" }).map((row) => row.id),
    ).toEqual(["libro-1"]);
    expect(
      filterKnowledgeResources(resources, { ...DEFAULT_KNOWLEDGE_FILTERS, query: "cartera" }).map((row) => row.id),
    ).toEqual(["informe-1"]);
    expect(
      filterKnowledgeResources(resources, { ...DEFAULT_KNOWLEDGE_FILTERS, query: "manual_evo" }).map((row) => row.id),
    ).toEqual(["informe-2"]);
  });

  it("expone solo plataformas y subcategorías presentes en los datos", () => {
    expect(uniqueKnowledgePlatforms(resources)).toEqual(["canvas", "drive", "notion"]);
    expect(uniqueKnowledgeSubcategories(resources, "libro")).toEqual(["curso_libro"]);
    expect(uniqueKnowledgePlatforms(resources, "informe")).toEqual(["canvas", "drive"]);
  });
});
