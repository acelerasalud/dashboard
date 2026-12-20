import Anthropic from "@anthropic-ai/sdk";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  extractBearerToken,
  isAiGatewayConfigured,
  isAllowedDashboardRole,
  jsonError,
  readDashboardAiEnv,
} from "./lib/dashboardAiAuth";
import {
  buildDashboardContextBlock,
  compactDeliveryClients,
  selectKnowledgeResourcesForAi,
  sliceFromResult,
  type ClientDetailSlice,
  type DashboardAiSnapshot,
} from "./lib/dashboardAiContext";
import { resolveDetailClientIds, type NamedClient } from "./lib/dashboardAiNames";
import {
  buildUserPrompt,
  DASHBOARD_AI_SYSTEM_PROMPT,
  parseChatTurns,
} from "./lib/dashboardAiPrompt";

type ActiveContext = {
  readonly activeTab?: string;
  readonly clientId?: string;
  readonly clientName?: string;
};

type ChatRequestBody = {
  readonly messages?: unknown;
  readonly activeContext?: ActiveContext;
};

function readActiveContext(value: unknown): ActiveContext {
  if (!value || typeof value !== "object") {
    return {};
  }
  const record = value as Record<string, unknown>;
  return {
    activeTab: typeof record.activeTab === "string" ? record.activeTab : undefined,
    clientId: typeof record.clientId === "string" ? record.clientId : undefined,
    clientName: typeof record.clientName === "string" ? record.clientName : undefined,
  };
}

function asNamedClients(data: unknown): NamedClient[] {
  return compactDeliveryClients(data)
    .filter((row) => typeof row.id === "string" && typeof row.client_name === "string")
    .map((row) => ({ id: String(row.id), client_name: String(row.client_name) }));
}

async function loadDashboardSnapshot(
  supabase: SupabaseClient,
  question: string,
  activeContext: ActiveContext,
): Promise<DashboardAiSnapshot> {
  const [
    cerradoMonthly,
    funnelMonthly,
    closersMonthly,
    acquisitionSummary,
    zerochats,
    calls,
    deliveryGlobal,
    deliveryMentors,
    deliveryClients,
    deliveryAlerts,
    contentSummary,
    contentCreations,
    contentIdeas,
    knowledgeSummary,
    knowledgeResources,
  ] = await Promise.allSettled([
    supabase.from("v_cerrado_cohort_monthly").select("*").order("month_key"),
    supabase.from("v_funnel_cohort_monthly").select("*").order("month_key"),
    supabase.from("v_closers_performance_monthly").select("*").order("month_key"),
    supabase.from("v_acquisition_summary").select("*").maybeSingle(),
    supabase.from("v_acquisition_zerochats").select("*"),
    supabase.from("v_acquisition_call_followups").select("*"),
    supabase.from("v_delivery_global_summary").select("*").maybeSingle(),
    supabase.from("v_delivery_mentor_summary").select("*").order("sort_order"),
    supabase.from("v_delivery_clients").select("*"),
    supabase.from("v_delivery_alerts").select("*").in("status", ["abierta", "en_curso"]),
    supabase.from("v_content_calendar_summary").select("*").maybeSingle(),
    supabase.from("v_content_bot_creations").select("*").order("created_date", { ascending: false }).limit(15),
    supabase.from("v_content_fathom_ideas").select("*").limit(15),
    supabase.from("v_knowledge_summary").select("*").maybeSingle(),
    supabase.from("v_knowledge_resources").select("*"),
  ]);

  const clientsSlice = sliceFromResult("v_delivery_clients", deliveryClients);
  const namedClients = clientsSlice.ok ? asNamedClients(clientsSlice.data) : [];
  const detailIds = resolveDetailClientIds({
    question,
    clients: namedClients,
    activeClientId: activeContext.clientId,
  });

  const clientDetails: ClientDetailSlice[] = [];
  for (const clientId of detailIds) {
    const clientName =
      namedClients.find((client) => client.id === clientId)?.client_name ??
      activeContext.clientName ??
      clientId;
    const [monthly, weekly, decisions] = await Promise.allSettled([
      supabase
        .from("v_delivery_client_monthly_metrics")
        .select("*")
        .eq("client_id", clientId)
        .order("month_start", { ascending: false }),
      supabase
        .from("delivery_client_weekly_metrics")
        .select("*")
        .eq("client_id", clientId)
        .order("week_start", { ascending: false })
        .limit(12),
      supabase
        .from("delivery_client_decisions")
        .select("*")
        .eq("client_id", clientId)
        .order("decision_date", { ascending: false }),
    ]);
    clientDetails.push({
      clientId,
      clientName,
      monthly: sliceFromResult("v_delivery_client_monthly_metrics", monthly),
      weekly: sliceFromResult("delivery_client_weekly_metrics", weekly),
      decisions: sliceFromResult("delivery_client_decisions", decisions),
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    activeContext,
    caja: {
      cerradoMonthly: sliceFromResult("v_cerrado_cohort_monthly", cerradoMonthly),
      funnelMonthly: sliceFromResult("v_funnel_cohort_monthly", funnelMonthly),
      closersMonthly: sliceFromResult("v_closers_performance_monthly", closersMonthly),
    },
    adquisicion: {
      summary: sliceFromResult("v_acquisition_summary", acquisitionSummary),
      zerochats: sliceFromResult("v_acquisition_zerochats", zerochats),
      calls: sliceFromResult("v_acquisition_call_followups", calls),
    },
    entrega: {
      global: sliceFromResult("v_delivery_global_summary", deliveryGlobal),
      mentors: sliceFromResult("v_delivery_mentor_summary", deliveryMentors),
      clients: clientsSlice,
      alerts: sliceFromResult("v_delivery_alerts", deliveryAlerts),
    },
    contenido: {
      calendarSummary: sliceFromResult("v_content_calendar_summary", contentSummary),
      botCreations: sliceFromResult("v_content_bot_creations", contentCreations),
      fathomIdeas: sliceFromResult("v_content_fathom_ideas", contentIdeas),
    },
    conocimientos: {
      summary: sliceFromResult("v_knowledge_summary", knowledgeSummary),
      resources: (() => {
        const slice = sliceFromResult("v_knowledge_resources", knowledgeResources);
        return slice.ok ? { ...slice, data: selectKnowledgeResourcesForAi(slice.data, question) } : slice;
      })(),
    },
    clientDetails,
  };
}

function streamClaudeResponse(options: {
  readonly model: string;
  readonly contextBlock: string;
  readonly turns: ReturnType<typeof parseChatTurns>;
}): Response {
  const anthropic = new Anthropic();
  const turns = options.turns ?? [];
  const lastQuestion = turns[turns.length - 1]?.content ?? "";
  const history = turns.slice(0, -1);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const messageStream = anthropic.messages.stream({
          model: options.model,
          max_tokens: 2048,
          system: DASHBOARD_AI_SYSTEM_PROMPT,
          messages: [
            ...history.map((turn) => ({ role: turn.role, content: turn.content })),
            { role: "user", content: buildUserPrompt(lastQuestion, options.contextBlock) },
          ],
        });

        for await (const event of messageStream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        controller.close();
      } catch (error) {
        const message = error instanceof Error ? error.message : "No se pudo completar la respuesta de Claude.";
        controller.enqueue(encoder.encode(`\n\n[Error] ${message}`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export default async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return jsonError(405, "Usa POST para consultar el mini chat.");
    }

    const token = extractBearerToken(req.headers.get("authorization"));
    if (!token) {
      return jsonError(401, "Falta la cabecera Authorization: Bearer <access_token>.");
    }

    const supabaseEnv = readDashboardAiEnv();
    if (!supabaseEnv) {
      return jsonError(
        503,
        "Faltan VITE_SUPABASE_URL / SUPABASE_URL o VITE_SUPABASE_ANON_KEY / SUPABASE_ANON_KEY en el runtime de la función.",
      );
    }

    const supabase = createClient(supabaseEnv.supabaseUrl, supabaseEnv.supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return jsonError(401, "La sesión de Supabase no es válida.");
    }

    const { data: profile, error: profileError } = await supabase
      .from("dashboard_users")
      .select("role, is_active")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (profileError || !profile || profile.is_active !== true || !isAllowedDashboardRole(profile.role)) {
      return jsonError(401, "El usuario no tiene rol ceo o direccion activo.");
    }

    if (!isAiGatewayConfigured()) {
      return jsonError(
        503,
        "Hace falta activar Netlify AI Gateway o configurar ANTHROPIC_API_KEY para usar el mini chat con Claude.",
      );
    }

    let body: ChatRequestBody;
    try {
      body = (await req.json()) as ChatRequestBody;
    } catch {
      return jsonError(400, "El cuerpo de la petición debe ser JSON válido.");
    }

    const turns = parseChatTurns(body.messages);
    if (!turns) {
      return jsonError(400, "Envía messages con al menos un turno de usuario.");
    }

    const activeContext = readActiveContext(body.activeContext);
    const question = turns[turns.length - 1]?.content ?? "";
    const snapshot = await loadDashboardSnapshot(supabase, question, activeContext);
    const contextBlock = buildDashboardContextBlock(snapshot);
    const model = process.env.CLAUDE_MODEL || "claude-sonnet-4-6";

    return streamClaudeResponse({ model, contextBlock, turns });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo completar la consulta del mini chat.";
    return jsonError(500, message);
  }
};

export const config = { path: "/api/dashboard-ai-chat", method: "POST" };
