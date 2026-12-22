import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EntregaRepository } from "../../src/application/entrega/ports";
import type { DeliveryClient, DeliveryClientDetail } from "../../src/domain/entrega/entities";
import { normalizeClientDossier } from "../../src/domain/entrega/dossier";
import { ok } from "../../src/domain/shared/Result";
import { ClientFile } from "../../src/presentation/entrega/ClientFile";
import { ClientName } from "../../src/presentation/entrega/ClientName";
import { MentorTab } from "../../src/presentation/entrega/MentorTab";
import type { EntregaSnapshot } from "../../src/application/entrega/dtos";

function client(overrides: Partial<DeliveryClient> & Pick<DeliveryClient, "id" | "clientName" | "program">): DeliveryClient {
  return {
    mentorCode: "mentor-ficticio",
    mentorName: "Mentor Ficticio",
    slackChannelId: null,
    slackChannelName: null,
    slackChannelUrl: null,
    driveSheetId: null,
    driveSheetUrl: null,
    hasLaunched: true,
    deliveryStatus: "vendiendo",
    lastActivityAt: null,
    salesReportedCount: 0,
    salesSources: [],
    statusSummary: "Resumen ficticio",
    weeksWithMetricsCount: 0,
    latestWeekStart: null,
    openAlertsCount: 0,
    criticalAlertsCount: 0,
    lastDecisionDate: null,
    lastDecisionTitle: null,
    lastDecisionSummary: null,
    ...overrides,
  };
}

const escala = client({ id: "e1", clientName: "Cliente Ficticio Escala", program: "Escala" });
const acelera = client({ id: "a1", clientName: "Cliente Ficticio Acelera", program: "Acelera" });

const snapshot: EntregaSnapshot = {
  summary: {
    totalActiveClients: 2,
    sinLanzarCount: 0,
    sinLanzarPctTotal: 0,
    enMercadoCount: 2,
    enMercadoPctTotal: 100,
    vendiendoCount: 2,
    vendiendoPctMercado: 100,
    estancadoCount: 0,
    estancadoPctMercado: 0,
    inactivoCount: 0,
    inactivoPctMercado: 0,
    escalaCount: 1,
    clientsWithSheetCount: 0,
    totalSalesReported: 0,
    openAlertsCount: 0,
    criticalAlertsCount: 0,
    highAlertsCount: 0,
    mediumAlertsCount: 0,
    lastSyncedAt: null,
  },
  mentors: [
    {
      mentorCode: "mentor-ficticio",
      mentorName: "Mentor Ficticio",
      slackUserId: null,
      isActive: true,
      sortOrder: 1,
      totalActiveClients: 2,
      sinLanzarCount: 0,
      enMercadoCount: 2,
      vendiendoCount: 2,
      vendiendoPctMercado: 100,
      estancadoCount: 0,
      estancadoPctMercado: 0,
      inactivoCount: 0,
      inactivoPctMercado: 0,
      totalSalesReported: 0,
      openAlertsCount: 0,
      criticalAlertsCount: 0,
    },
  ],
  clients: [escala, acelera],
  alerts: [],
  benchmarks: [],
};

function detail(overrides: Partial<DeliveryClientDetail> = {}): DeliveryClientDetail {
  return {
    client: escala,
    weeks: [],
    months: [],
    decisions: [],
    alerts: [],
    auditRequests: [],
    benchmarks: [],
    dossier: null,
    dossierState: "missing",
    dossierError: null,
    ...overrides,
  };
}

const repository = {
  load: async () => ok(snapshot),
  loadClientDetail: async () => ok(detail()),
  updateAlertStatus: async () => ok("abierta" as const),
  createAuditRequest: async () =>
    ok({
      id: "r1",
      clientId: "e1",
      requestedBy: "ceo",
      requestedAt: "2026-12-22T00:00:00Z",
      targetBot: "ENTREGO",
      promptPayload: "{}",
      status: "pendiente" as const,
    }),
} as EntregaRepository;

describe("destacado de clientes Escala", () => {
  it("subraya y nombra el programa Escala, y deja Acelera igual", () => {
    const escalaHtml = renderToStaticMarkup(<ClientName name={escala.clientName} program={escala.program} />);
    const aceleraHtml = renderToStaticMarkup(<ClientName name={acelera.clientName} program={acelera.program} />);
    expect(escalaHtml).toContain("client-name-escala");
    expect(escalaHtml).toContain("Cliente de Escala");
    expect(aceleraHtml).not.toContain("client-name-escala");
    expect(aceleraHtml).toContain("Cliente Ficticio Acelera");
  });

  it("marca Escala en la tabla por mentor", () => {
    const html = renderToStaticMarkup(
      <MentorTab snapshot={snapshot} selectedMentor="mentor-ficticio" onMentorChange={() => undefined} onOpenClient={() => undefined} />,
    );
    expect(html).toContain("client-name-escala");
    expect(html).toContain("Cliente Ficticio Escala");
    expect(html).toContain("Cliente Ficticio Acelera");
  });
});

describe("ficha con expediente", () => {
  it("muestra un mensaje claro si el cliente no tiene expediente y conserva el resto de la ficha", () => {
    const html = renderToStaticMarkup(
      <ClientFile
        detail={detail()}
        requestedBy="ceo"
        repository={repository}
        onClose={() => undefined}
        onDetailChange={() => undefined}
      />,
    );
    expect(html).toContain("Este cliente todavía no tiene expediente cargado");
    expect(html).toContain("Resumen de estado");
    const aceleraHtml = renderToStaticMarkup(
      <ClientFile
        detail={detail({ client: acelera })}
        requestedBy="ceo"
        repository={repository}
        onClose={() => undefined}
        onDetailChange={() => undefined}
      />,
    );
    expect(aceleraHtml).toContain("Este cliente todavía no tiene expediente cargado");
    expect(aceleraHtml).toContain("Resumen de estado");
    expect(aceleraHtml).not.toContain("client-name-escala");
    expect(html).toContain("Métricas");
    expect(html).toContain("Auditoría ENTREGO");
    expect(html).toContain("client-name-escala");
  });

  it("pinta el expediente normalizado con Sin dato y mes parcial", () => {
    const dossier = normalizeClientDossier({
      clientId: "e1",
      schemaVersion: "1.0",
      generatedAt: "2026-12-22",
      portfolioStatus: "BLANCO (nota ficticia)",
      entryProposal: "Propuesta ficticia",
      goals: { propuesta_unica_diferencial: "Propuesta ficticia", objetivos_pactados: ["Objetivo ficticio"] },
      historyPillars: {
        resumen_historico: "Histórico ficticio",
        pilares: { pilar_2_vsl: { estado: "en_curso", detalle: "Detalle ficticio" } },
      },
      metrics: {
        meses: [
          {
            month: "2026-11",
            month_label: "Noviembre 2026",
            parcial: true,
            inversion: "sin dato",
            seguidores: 8,
            llamadas: null,
            ventas: "SIN_DATO",
            weeks: [{ label: "S1", inversion: "sin dato", seguidores: 8, llamadas: null, ventas: null }],
          },
        ],
      },
      claudeDebate: {
        interpretacion_global: "Interpretación ficticia",
        cuellos_de_botella: [],
        siguientes_pasos_claude: ["Paso ficticio"],
        hilo_url: "https://example.com/hilo",
      },
      actionChecklist: [
        { prioridad: 1, accion: "Acción ficticia", plazo: "Esta semana", metrica_exito: "Métrica ficticia", estado: "pendiente" },
      ],
      igMetaAudit: { resumen_ig: "IG ficticio", resumen_meta_ads: "Meta ficticio" },
      missingData: ["Falta ficticia"],
      claudeDebateUrl: "https://example.com/hilo",
      bookUrl: "https://example.com/libro",
    });
    const html = renderToStaticMarkup(
      <ClientFile
        detail={detail({ dossier, dossierState: "ready" })}
        requestedBy="ceo"
        repository={repository}
        onClose={() => undefined}
        onDetailChange={() => undefined}
      />,
    );
    expect(html).toContain("Expediente");
    expect(html).toContain("BLANCO (nota ficticia)");
    expect(html).toContain("Propuesta ficticia");
    expect(html).toContain("Sin dato");
    expect(html).toContain("parcial");
    expect(html).toContain("nov 26");
    expect(html).toContain("Abrir el Libro");
    expect(html).toContain("https://example.com/hilo");
    expect(html).toContain("Resumen de estado");
  });
});
