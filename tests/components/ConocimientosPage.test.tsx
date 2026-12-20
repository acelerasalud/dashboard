import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ConocimientosRepository } from "../../src/application/conocimientos/ports";
import type { ConocimientosSnapshot } from "../../src/application/conocimientos/dtos";
import { ConocimientosPage } from "../../src/presentation/conocimientos/ConocimientosPage";
import { ok } from "../../src/domain/shared/Result";

const snapshot: ConocimientosSnapshot = {
  summary: {
    totalResources: 2,
    totalLibros: 1,
    totalInformes: 1,
    latestPublishedDate: "2026-12-20",
  },
  resources: [
    {
      id: "libro-1",
      externalKey: "notion:libro",
      category: "libro",
      subcategory: "curso_libro",
      title: "Buy Back Your Time — Dan Martell",
      authorOrSource: "Dan Martell",
      summary: null,
      url: "https://app.notion.com/p/libro",
      platform: "notion",
      tags: ["libro"],
      publishedDate: "2026-12-07",
      isFeatured: true,
      status: "activo",
      createdAt: "2026-12-07T10:00:00.000Z",
      updatedAt: "2026-12-07T10:00:00.000Z",
    },
    {
      id: "informe-1",
      externalKey: "canvas:informe",
      category: "informe",
      subcategory: "informe_semanal",
      title: "INFORME de cartera y mentoras · 14–20 dic 2026",
      authorOrSource: "@Informes",
      summary: null,
      url: "https://cursor.com/canvas/store/informe",
      platform: "canvas",
      tags: ["informe_semanal"],
      publishedDate: "2026-12-20",
      isFeatured: false,
      status: "activo",
      createdAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-20T10:00:00.000Z",
    },
  ],
};

const repository: ConocimientosRepository = {
  async load() {
    return ok(snapshot);
  },
  async insert() {
    return ok(snapshot.resources[0]!);
  },
  async archive(id) {
    return ok(id);
  },
};

describe("ConocimientosPage", () => {
  it("muestra el resumen, los filtros con contador y los enlaces reales", () => {
    const html = renderToStaticMarkup(
      <ConocimientosPage snapshot={snapshot} repository={repository} onSnapshotChange={() => undefined} />,
    );
    expect(html).toContain("Total recursos");
    expect(html).toContain("Libros · 1");
    expect(html).toContain("Informes · 1");
    expect(html).toContain("Buy Back Your Time — Dan Martell");
    expect(html).toContain("INFORME de cartera y mentoras · 14–20 dic 2026");
    expect(html).toContain("Abrir ↗");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("+ Añadir enlace");
    expect(html).toContain("Destacado");
    expect(html).toContain("Curso / libro");
    expect(html).toContain("Page");
    expect(html).not.toContain("Próximamente");
  });

  it("muestra el estado vacío cuando no hay recursos", () => {
    const html = renderToStaticMarkup(
      <ConocimientosPage
        snapshot={{
          summary: { totalResources: 0, totalLibros: 0, totalInformes: 0, latestPublishedDate: null },
          resources: [],
        }}
        repository={repository}
        onSnapshotChange={() => undefined}
      />,
    );
    expect(html).toContain("Sin resultados");
    expect(html).toContain("No hay enlaces activos que coincidan");
  });
});
