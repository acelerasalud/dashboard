import { describe, expect, it } from "vitest";
import {
  buildKnowledgeExternalKey,
  inferKnowledgePlatform,
  isHttpUrl,
  validateKnowledgeDraft,
} from "../../src/domain/conocimientos/url";
import { addKnowledgeResource } from "../../src/application/conocimientos/manageKnowledge";
import type { ConocimientosRepository } from "../../src/application/conocimientos/ports";
import type { ConocimientosSnapshot } from "../../src/application/conocimientos/dtos";
import { ok } from "../../src/domain/shared/Result";

const emptyRepo: ConocimientosRepository = {
  async load() {
    return ok<ConocimientosSnapshot>({
      summary: { totalResources: 0, totalLibros: 0, totalInformes: 0, latestPublishedDate: null },
      resources: [],
    });
  },
  async insert(input) {
    return ok({
      id: "new",
      externalKey: input.externalKey,
      category: input.category,
      subcategory: input.subcategory,
      title: input.title,
      authorOrSource: input.authorOrSource,
      summary: input.summary,
      url: input.url,
      platform: input.platform,
      tags: [],
      publishedDate: input.publishedDate,
      isFeatured: false,
      status: "activo",
      createdAt: "2026-12-20T00:00:00.000Z",
      updatedAt: "2026-12-20T00:00:00.000Z",
    });
  },
  async archive(id) {
    return ok(id);
  },
};

describe("conocimientos url", () => {
  it("acepta solo URLs http o https", () => {
    expect(isHttpUrl("https://app.notion.com/p/abc")).toBe(true);
    expect(isHttpUrl("http://example.com")).toBe(true);
    expect(isHttpUrl("ftp://example.com")).toBe(false);
    expect(isHttpUrl("notion.so/abc")).toBe(false);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
  });

  it("infiere la plataforma desde la URL y genera una clave limpia", () => {
    expect(inferKnowledgePlatform("https://app.notion.com/p/abc")).toBe("notion");
    expect(inferKnowledgePlatform("https://cursor.com/canvas/store/abc")).toBe("canvas");
    expect(inferKnowledgePlatform("https://drive.google.com/drive/folders/abc")).toBe("drive");
    expect(inferKnowledgePlatform("https://docs.google.com/document/d/abc")).toBe("docs");
    expect(inferKnowledgePlatform("https://acelerasalud.com")).toBe("web");
    expect(buildKnowledgeExternalKey("notion", "Buy Back Your Time", 1700000000000)).toMatch(
      /^notion:buy-back-your-time-/,
    );
  });

  it("rechaza al añadir un enlace si la URL no es http(s)", async () => {
    const invalid = validateKnowledgeDraft({
      title: "Informe nuevo",
      category: "informe",
      url: "ftp://example.com/informe",
      platform: "web",
      authorOrSource: "",
      subcategory: "",
      publishedDate: "",
      summary: "",
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.message).toContain("http://");
    }

    const added = await addKnowledgeResource(emptyRepo, {
      title: "Informe nuevo",
      category: "informe",
      url: "nota-interna",
      platform: "web",
      authorOrSource: "",
      subcategory: "",
      publishedDate: "",
      summary: "",
    });
    expect(added.ok).toBe(false);
  });
});
