import { describe, expect, it } from "vitest";
import {
  buildDashboardContextBlock,
  compactDeliveryClients,
  compactOpenAlerts,
  selectKnowledgeResourcesForAi,
  summarizeCallFollowups,
  summarizeZerochats,
  type DashboardAiSnapshot,
} from "../../netlify/functions/lib/dashboardAiContext";

const snapshot: DashboardAiSnapshot = {
  generatedAt: "2026-12-20T21:00:00.000Z",
  activeContext: { activeTab: "caja", clientId: "c1", clientName: "Ana Tortonda" },
  caja: {
    cerradoMonthly: {
      source: "v_cerrado_cohort_monthly",
      ok: true,
      data: [{ month_key: "2026-12", facturado_eur: 12000, recolectado_de_lo_facturado_eur: 8000 }],
    },
    funnelMonthly: { source: "v_funnel_cohort_monthly", ok: true, data: [{ month_key: "2026-12", funnel: "vsl" }] },
    closersMonthly: { source: "v_closers_performance_monthly", ok: true, data: [{ closer_name: "Andrea", cierres_count: 4 }] },
  },
  adquisicion: {
    summary: { source: "v_acquisition_summary", ok: true, data: { zerochats_total: 12, calls_total: 8 } },
    zerochats: {
      source: "v_acquisition_zerochats",
      ok: true,
      data: [
        { contact_name: "Lead A", status: "pendiente", priority: "alta", followup_reason: "sin respuesta" },
        { contact_name: "Lead B", status: "descartado", priority: "baja" },
      ],
    },
    calls: {
      source: "v_acquisition_call_followups",
      ok: true,
      data: [{ contact_name: "Call A", followup_status: "pendiente", priority: "alta", has_fathom: true, call_status: "seguimiento" }],
    },
  },
  entrega: {
    global: { source: "v_delivery_global_summary", ok: true, data: { total_active_clients: 107, critical_alerts_count: 3 } },
    mentors: { source: "v_delivery_mentor_summary", ok: true, data: [{ mentor_name: "Alicia", total_active_clients: 34 }] },
    clients: {
      source: "v_delivery_clients",
      ok: true,
      data: [
        {
          id: "c1",
          client_name: "Ana Tortonda",
          mentor_name: "Alicia",
          program: "Acelera",
          delivery_status: "vendiendo",
          sales_reported_count: 2,
          open_alerts_count: 1,
          critical_alerts_count: 1,
          weeks_with_metrics_count: 6,
          status_summary: "Vendiendo con alerta crítica",
          slack_channel_id: "C1",
        },
      ],
    },
    alerts: {
      source: "v_delivery_alerts",
      ok: true,
      data: [
        { id: "a1", client_name: "Ana Tortonda", severity: "critica", status: "abierta", title: "Sin ventas" },
        { id: "a2", client_name: "Otra", severity: "media", status: "resuelta", title: "Cerrada" },
      ],
    },
  },
  contenido: {
    calendarSummary: {
      source: "v_content_calendar_summary",
      ok: true,
      data: { continuous_coverage_until: "2026-12-30", first_missing_reel_date: "2026-12-31", reels_to_record_next_30d: 7 },
    },
    botCreations: {
      source: "v_content_bot_creations",
      ok: true,
      data: [{ title: "CON-73", source_bot: "CONTENIDO", status: "listo_revision" }],
    },
    fathomIdeas: {
      source: "v_content_fathom_ideas",
      ok: true,
      data: [{ idea_title: "Subiste 3 vídeos", suggested_format: "reel", status: "nueva" }],
    },
  },
  conocimientos: {
    summary: {
      source: "v_knowledge_summary",
      ok: true,
      data: { total_resources: 82, total_libros: 7, total_informes: 75, latest_published_date: "2026-12-20" },
    },
    resources: {
      source: "v_knowledge_resources",
      ok: true,
      data: [
        {
          title: "Buy Back Your Time — Dan Martell",
          category: "libro",
          published_date: "2026-12-07",
          url: "https://app.notion.com/p/42f7ee11bf5c815b92dcc9bd8593477d",
          is_featured: true,
        },
      ],
    },
  },
  clientDetails: [
    {
      clientId: "c1",
      clientName: "Ana Tortonda",
      monthly: { source: "v_delivery_client_monthly_metrics", ok: true, data: [{ month_key: "2026-12", ventas: 2 }] },
      weekly: { source: "delivery_client_weekly_metrics", ok: true, data: [{ week_start: "2026-12-14", week_label: "S3" }] },
      decisions: { source: "delivery_client_decisions", ok: true, data: [{ decision_date: "2026-12-10", title: "Revisar oferta" }] },
    },
  ],
};

describe("dashboard AI context", () => {
  it("resume adquisición y recorta alumnos y alertas a campos clave", () => {
    expect(summarizeZerochats(snapshot.adquisicion.zerochats.data)).toMatchObject({
      total: 2,
      by_status: { pendiente: 1, descartado: 1 },
    });
    expect(summarizeCallFollowups(snapshot.adquisicion.calls.data)).toMatchObject({
      total: 1,
      with_fathom: 1,
    });
    expect(compactDeliveryClients(snapshot.entrega.clients.data)[0]).toEqual({
      id: "c1",
      client_name: "Ana Tortonda",
      mentor_name: "Alicia",
      program: "Acelera",
      delivery_status: "vendiendo",
      sales_reported_count: 2,
      open_alerts_count: 1,
      critical_alerts_count: 1,
      weeks_with_metrics_count: 6,
      status_summary: "Vendiendo con alerta crítica",
    });
    expect(compactOpenAlerts(snapshot.entrega.alerts.data)).toHaveLength(1);
  });

  it("construye un bloque de contexto con cifras reales y detalle de alumno", () => {
    const block = buildDashboardContextBlock(snapshot);
    expect(block).toContain("v_cerrado_cohort_monthly");
    expect(block).toContain("12000");
    expect(block).toContain("Ana Tortonda");
    expect(block).toContain("total_active_clients");
    expect(block).toContain("107");
    expect(block).toContain("v_delivery_client_monthly_metrics");
    expect(block).toContain("Revisar oferta");
    expect(block).toContain("v_content_calendar_summary");
    expect(block).toContain("2026-12-30");
    expect(block).toContain("CON-73");
    expect(block).toContain("Subiste 3 vídeos");
    expect(block).toContain("v_knowledge_summary");
    expect(block).toContain("Buy Back Your Time — Dan Martell");
    expect(block).toContain("https://app.notion.com/p/42f7ee11bf5c815b92dcc9bd8593477d");
    expect(block).not.toContain("slack_channel_id");
  });

  it("selecciona destacados, libros e informes que coinciden con la pregunta", () => {
    const selected = selectKnowledgeResourcesForAi(
      [
        {
          id: "1",
          title: "Buy Back Your Time — Dan Martell",
          category: "libro",
          url: "https://app.notion.com/p/libro",
          published_date: "2026-12-07",
          is_featured: true,
        },
        {
          id: "2",
          title: "INFORME de cartera y mentoras · 14–20 dic 2026",
          category: "informe",
          subcategory: "informe_semanal",
          url: "https://cursor.com/canvas/store/semanal",
          published_date: "2026-12-20",
          is_featured: false,
          tags: ["informe_semanal"],
        },
        {
          id: "3",
          title: "Informe: Administración · 16 dic",
          category: "informe",
          url: "https://cursor.com/canvas/store/admin",
          published_date: "2026-12-16",
          is_featured: false,
        },
      ],
      "pásame el informe semanal de cartera",
    );
    expect(selected.map((row) => row.title)).toEqual([
      "Buy Back Your Time — Dan Martell",
      "INFORME de cartera y mentoras · 14–20 dic 2026",
      "Informe: Administración · 16 dic",
    ]);
    expect(selected[1]?.url).toBe("https://cursor.com/canvas/store/semanal");
  });

  it("deja constancia cuando una fuente no está disponible", () => {
    const block = buildDashboardContextBlock({
      ...snapshot,
      caja: {
        ...snapshot.caja,
        cerradoMonthly: { source: "v_cerrado_cohort_monthly", ok: false, error: "RLS", data: null },
      },
    });
    expect(block).toContain("NO DISPONIBLE (RLS)");
  });
});
