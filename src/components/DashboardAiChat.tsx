import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

export type DashboardAiChatMessage = {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly content: string;
};

export type DashboardAiChatProps = {
  readonly getAccessToken: () => Promise<string | null>;
  readonly activeTab: string;
  readonly activeClientId?: string | null;
  readonly activeClientName?: string | null;
};

const DEFAULT_CHIPS = [
  "Resumen de caja de diciembre",
  "Alumnos con alertas críticas",
  "¿Cómo van los closers?",
] as const;

function nextId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function DashboardAiChat({
  getAccessToken,
  activeTab,
  activeClientId,
  activeClientName,
}: DashboardAiChatProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<DashboardAiChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const chips = useMemo(() => {
    const items: string[] = [...DEFAULT_CHIPS];
    if (activeClientName) {
      items.unshift(`Analiza a ${activeClientName}`);
    }
    if (activeTab === "conocimientos") {
      items.unshift("Pásame el enlace del último informe semanal");
    }
    return items;
  }, [activeClientName, activeTab]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, open, streaming]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function sendQuestion(question: string) {
    const content = question.trim();
    if (!content || streaming) {
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      setError("No hay una sesión activa de Supabase. Vuelve a entrar al dashboard.");
      return;
    }

    const userMessage: DashboardAiChatMessage = { id: nextId(), role: "user", content };
    const assistantId = nextId();
    const history = [...messages, userMessage];
    setMessages([...history, { id: assistantId, role: "assistant", content: "" }]);
    setDraft("");
    setError(null);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/dashboard-ai-chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: history.map((message) => ({ role: message.role, content: message.content })),
          activeContext: {
            activeTab,
            clientId: activeClientId ?? undefined,
            clientName: activeClientName ?? undefined,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? `El mini chat respondió ${response.status}.`);
      }
      if (!response.body) {
        throw new Error("La respuesta de Claude llegó vacía.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        assistantText += decoder.decode(value, { stream: true });
        const snapshot = assistantText;
        setMessages((current) =>
          current.map((message) => (message.id === assistantId ? { ...message, content: snapshot } : message)),
        );
      }
    } catch (caught) {
      if (controller.signal.aborted) {
        return;
      }
      const message = caught instanceof Error ? caught.message : "No se pudo consultar a Claude.";
      setError(message);
      setMessages((current) => current.filter((item) => item.id !== assistantId || item.content));
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(draft);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendQuestion(draft);
    }
  }

  function clearConversation() {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setStreaming(false);
  }

  return (
    <div className="ai-chat-root">
      {open ? (
        <section className="ai-chat-panel" aria-label="Mini chat con Claude">
          <header className="ai-chat-head">
            <div>
              <p className="ai-chat-kicker">Asistente de dirección</p>
              <h2>IA · Claude</h2>
            </div>
            <div className="ai-chat-head-actions">
              <button className="btn" type="button" onClick={clearConversation}>
                Limpiar
              </button>
              <button className="btn" type="button" onClick={() => setOpen(false)}>
                Cerrar
              </button>
            </div>
          </header>

          <div className="ai-chat-chips">
            {chips.map((chip) => (
              <button key={chip} className="ai-chat-chip" type="button" onClick={() => void sendQuestion(chip)} disabled={streaming}>
                {chip}
              </button>
            ))}
          </div>

          <div className="ai-chat-log" ref={listRef}>
            {messages.length === 0 ? (
              <p className="ai-chat-empty">Pregunta por caja, closers, adquisición o cualquier alumno del dashboard.</p>
            ) : (
              messages.map((message) => (
                <article key={message.id} className={`ai-chat-bubble ${message.role}`}>
                  <span>{message.role === "user" ? "Tú" : "Claude"}</span>
                  <p>{message.content || (streaming ? "Consultando datos reales…" : "")}</p>
                </article>
              ))
            )}
            {streaming ? <div className="ai-chat-loading">Claude está respondiendo…</div> : null}
          </div>

          {error ? <div className="ai-chat-error">{error}</div> : null}

          <form className="ai-chat-form" onSubmit={onSubmit}>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Pregunta en lenguaje natural…"
              rows={2}
              disabled={streaming}
            />
            <button className="btn primary" type="submit" disabled={streaming || !draft.trim()}>
              Enviar
            </button>
          </form>
        </section>
      ) : null}

      <button
        className="ai-chat-fab"
        type="button"
        aria-expanded={open}
        aria-label="Abrir mini chat con Claude"
        onClick={() => setOpen((current) => !current)}
      >
        IA · Claude
      </button>
    </div>
  );
}
