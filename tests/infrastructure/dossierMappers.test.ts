import { describe, expect, it } from "vitest";
import { isMissingDossierTableError, mapClientDossier } from "../../src/infrastructure/supabase/dossierMappers";

describe("lectura del expediente", () => {
  it("detecta que la tabla de expedientes todavía no existe", () => {
    expect(isMissingDossierTableError("42P01", 'relation "public.delivery_client_dossiers" does not exist')).toBe(true);
    expect(isMissingDossierTableError("PGRST205", "Could not find the table 'public.delivery_client_dossiers' in the schema cache")).toBe(
      true,
    );
    expect(isMissingDossierTableError("42501", "permission denied for table delivery_clients")).toBe(false);
  });

  it("mapea una fila de expediente ficticia", () => {
    const mapped = mapClientDossier({
      client_id: "cli-ficticio",
      schema_version: "1.0-libro-escala",
      generated_at: "2026-12-22T00:00:00Z",
      portfolio_status: "ROJO (nota ficticia)",
      entry_proposal: "sin dato",
      goals: {
        propuesta_unica_diferencial: "sin dato",
        objetivos_pactados: ["Objetivo ficticio"],
      },
      history_pillars: { resumen_historico: "Histórico ficticio", pilares: {} },
      metrics: { meses: [] },
      claude_debate: { interpretacion_global: "Debate ficticio", url_proyecto_claude: "https://example.com/proyecto" },
      action_checklist: [],
      ig_meta_audit: { resumen_ig: "sin dato", resumen_meta_ads: "sin dato" },
      missing_data: ["Dato ficticio"],
      claude_debate_url: "https://example.com/hilo",
      book_url: null,
    });
    expect(mapped.ok).toBe(true);
    if (!mapped.ok) return;
    expect(mapped.value.portfolioStatus).toBe("ROJO (nota ficticia)");
    expect(mapped.value.entryProposal).toBe("Sin dato");
    expect(mapped.value.debate.status).toBe("ok");
    if (mapped.value.debate.status !== "ok") return;
    expect(mapped.value.debate.value.url).toBe("https://example.com/hilo");
  });
});
