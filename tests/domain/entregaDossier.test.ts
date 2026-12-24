import { describe, expect, it } from "vitest";
import {
  SIN_DATO_LABEL,
  displayDossierText,
  isMissingDossierValue,
  dossierChartLabels,
  normalizeChecklistBlock,
  normalizeClientDossier,
  normalizeDebateBlock,
  normalizeHistoryBlock,
  normalizeMetricsBlock,
  parseDossierNumber,
  type DossierRecord,
} from "../../src/domain/entrega/dossier";
import { isEscalaProgram } from "../../src/domain/entrega/escala";
import { safeHttpUrl } from "../../src/domain/entrega/safeUrl";

function record(overrides: Partial<DossierRecord> = {}): DossierRecord {
  return {
    clientId: "cli-ficticio",
    schemaVersion: "1.0-libro-escala",
    generatedAt: "2026-12-22",
    portfolioStatus: "AMARILLO (nota ficticia)",
    entryProposal: "Propuesta ficticia de entrada",
    goals: {
      propuesta_unica_diferencial: "Propuesta ficticia de entrada",
      fuente_propuesta: "Fuente ficticia",
      objetivos_pactados: ["Objetivo ficticio A", "sin dato"],
      garantia_o_condiciones: "SIN_DATO",
    },
    historyPillars: {
      resumen_historico: "Resumen ficticio",
      pilares: {
        pilar_1_social_media_funnel: { estado: "en_curso", detalle: "Detalle ficticio" },
        pilar_2_vsl: { estado: "Texto libre de estado muy largo para no romper la vista", detalle: "Otro detalle" },
      },
    },
    metrics: {},
    claudeDebate: {
      interpretacion_global: "Interpretación ficticia",
      cuellos_de_botella: [{ id: "F1", titulo: "Cuello ficticio", explicacion: "Explicación ficticia" }],
      siguientes_pasos_claude: ["Paso ficticio"],
      url_proyecto_claude: "https://example.com/proyecto",
    },
    actionChecklist: [
      {
        id: "F-01",
        prioridad: "P1",
        accion: "Acción ficticia",
        plazo: "sin dato",
        metrica_exito: "Métrica ficticia",
        estado: "pendiente",
      },
    ],
    igMetaAudit: {
      resumen_ig: "sin dato",
      resumen_meta_ads: "Resumen Meta ficticio",
      enlace_biblioteca: "javascript:alert(1)",
      capturas_verificadas: [],
    },
    missingData: ["Falta ficticia"],
    claudeDebateUrl: null,
    bookUrl: "https://example.com/libro",
    ...overrides,
  };
}

describe("normalización del expediente Escala", () => {
  it("acepta variantes de inversión, CAC relativo y series mensuales o semanales", () => {
    const variantA = normalizeMetricsBlock({
      meses: [
        {
          month: "2026-10",
          month_label: "Octubre 2026",
          inversion: 100,
          seguidores: 20,
          llamadas: 3,
          ventas: 1,
          cac_rel: 8.5,
          facturacion_estimada: 500,
          weeks: [{ label: "S1", inversion: 40, seguidores: 8, llamadas: 1, ventas: 1 }],
        },
      ],
    });
    const variantB = normalizeMetricsBlock({
      months: [
        {
          mes: "2026-10",
          mes_label: "Octubre 2026",
          inversion_eur: 100,
          nuevos_seguidores: 20,
          llamadas: 3,
          ventas: 1,
          cac_relativo: 8.5,
          facturacion_estimada_eur: 500,
          semanas: [{ semana: "S1", inversion_eur: 40, nuevos_seguidores: 8, llamadas: 1, ventas: 1 }],
        },
      ],
    });
    const variantC = normalizeMetricsBlock({
      serie_mensual_graficas: [
        {
          mes: "2026-10",
          mes_label: "Octubre 2026",
          inversion_eur: 100,
          seguidores: 20,
          llamadas: 3,
          ventas: 1,
          cac_relativo_pct: 8.5,
          facturacion_estimada_eur: 500,
        },
      ],
      meses: [
        {
          mes: "2026-10",
          metricas_protocolo_5: { cac_relativo: { valor: "n/d", raw: 8.5 } },
          semanas: [{ semana: "S1", cac_relativo_pct: 8.5 }],
        },
      ],
    });

    expect(variantA.status).toBe("ok");
    expect(variantB.status).toBe("ok");
    expect(variantC.status).toBe("ok");
    if (variantA.status !== "ok" || variantB.status !== "ok" || variantC.status !== "ok") return;
    expect(variantA.value.months[0]?.inversion).toBe(100);
    expect(variantB.value.months[0]?.inversion).toBe(100);
    expect(variantC.value.months[0]?.cacRelative).toBe(8.5);
    expect(variantA.value.weeks).toHaveLength(1);
    expect(variantB.value.weeks[0]?.followers).toBe(8);
    expect(variantC.value.weeks[0]?.cacRelative).toBe(8.5);
  });

  it("trata null, clave ausente, «sin dato» y «SIN_DATO» como Sin dato y no como 0", () => {
    expect(isMissingDossierValue(null)).toBe(true);
    expect(isMissingDossierValue(undefined)).toBe(true);
    expect(isMissingDossierValue("sin dato")).toBe(true);
    expect(isMissingDossierValue("SIN_DATO")).toBe(true);
    expect(parseDossierNumber(null)).toBeNull();
    expect(parseDossierNumber("sin dato")).toBeNull();
    expect(parseDossierNumber("SIN_DATO")).toBeNull();
    expect(parseDossierNumber(0)).toBe(0);
    expect(displayDossierText(null)).toBe(SIN_DATO_LABEL);

    const metrics = normalizeMetricsBlock({
      meses: [
        {
          month: "2026-11",
          inversion: "sin dato",
          seguidores: null,
          llamadas: "SIN_DATO",
          ventas: 0,
        },
      ],
    });
    expect(metrics.status).toBe("ok");
    if (metrics.status !== "ok") return;
    expect(metrics.value.months[0]?.inversion).toBeNull();
    expect(metrics.value.months[0]?.followers).toBeNull();
    expect(metrics.value.months[0]?.calls).toBeNull();
    expect(metrics.value.months[0]?.sales).toBe(0);
    expect(metrics.value.months[0]?.cacRelative).toBeNull();
  });

  it("señala los meses parciales", () => {
    const metrics = normalizeMetricsBlock({
      meses: [
        { month: "2026-11", month_label: "Noviembre 2026", parcial: true, inversion: 10 },
        { month: "2026-12", month_label: "Diciembre 2026 (corte ficticio)", inversion: 4 },
        { month: "2026-10", month_label: "Octubre 2026", parcial: false, inversion: 20 },
      ],
    });
    expect(metrics.status).toBe("ok");
    if (metrics.status !== "ok") return;
    expect(metrics.value.months.map((month) => month.partial)).toEqual([true, true, false]);
    expect(dossierChartLabels(metrics.value.months)).toEqual(["nov 26", "dic 26", "oct 26"]);
  });

  it("no tumba el expediente si un bloque tiene forma inesperada", () => {
    const dossier = normalizeClientDossier(
      record({
        metrics: "bloque roto",
        actionChecklist: { no: "es lista" },
      }),
    );
    expect(dossier.metrics.status).toBe("unexpected");
    expect(dossier.checklist.status).toBe("unexpected");
    expect(dossier.goals.status).toBe("ok");
    expect(dossier.history.status).toBe("ok");
    expect(dossier.portfolioStatus).toBe("AMARILLO (nota ficticia)");
  });

  it("solo acepta enlaces http o https y prefiere la URL del hilo", () => {
    expect(safeHttpUrl("https://example.com/hilo")).toBe("https://example.com/hilo");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("ftp://example.com")).toBeNull();
    const debate = normalizeDebateBlock(
      {
        interpretacion_global: "Texto",
        hilo_url: "https://example.com/hilo",
        url_proyecto_claude: "https://example.com/proyecto",
      },
      null,
    );
    expect(debate.status).toBe("ok");
    if (debate.status !== "ok") return;
    expect(debate.value.url).toBe("https://example.com/hilo");
    const dossier = normalizeClientDossier(record());
    expect(dossier.igMetaAudit.status).toBe("ok");
    if (dossier.igMetaAudit.status !== "ok") return;
    expect(dossier.igMetaAudit.value.libraryUrl).toBeNull();
    expect(dossier.bookUrl).toBe("https://example.com/libro");
  });

  it("muestra estados de pilar en texto libre sin inventar un color", () => {
    const history = normalizeHistoryBlock({
      resumen_historico: "Resumen",
      pilares: {
        pilar_2_vsl: { estado: "Texto libre de estado muy largo para no romper la vista", detalle: "Detalle" },
      },
    });
    expect(history.status).toBe("ok");
    if (history.status !== "ok") return;
    expect(history.value.pillars[0]?.status).toContain("Texto libre");
  });

  it("normaliza prioridades numéricas o P1 del checklist", () => {
    const checklist = normalizeChecklistBlock([
      { prioridad: 1, accion: "Uno", plazo: "Hoy", metrica_exito: "M", estado: "pendiente" },
      { prioridad: "P2", accion: "Dos", plazo: "Mañana", metrica_exito: "N", estado: "en_curso" },
    ]);
    expect(checklist.status).toBe("ok");
    if (checklist.status !== "ok") return;
    expect(checklist.value.map((item) => item.priority)).toEqual(["1", "P2"]);
  });
});

describe("programa Escala frente a Acelera", () => {
  it("reconoce Escala y deja Acelera sin marcar", () => {
    expect(isEscalaProgram("Escala")).toBe(true);
    expect(isEscalaProgram("Acelera")).toBe(false);
    expect(isEscalaProgram("")).toBe(false);
  });
});
