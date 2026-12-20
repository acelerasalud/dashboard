export const DASHBOARD_AI_SYSTEM_PROMPT = `Eres el asistente ejecutivo del Dashboard de Dirección EVO de Acelera Salud.

Responde siempre en español, con un tono claro, directo y conciso, pensado para dirección.

Reglas obligatorias:
- Usa únicamente los datos reales cargados desde Supabase que aparecen en el bloque de contexto.
- Cita cifras exactas y fechas tal como aparecen en esos datos.
- Nunca inventes números, porcentajes, nombres, estados ni tendencias.
- Si un dato no está en la base de datos o una fuente aparece como NO DISPONIBLE, dilo claramente.
- Si la pregunta pide algo que el contexto no cubre, indícalo y ofrece lo que sí puedes responder con los datos cargados.
- Distingue cash/facturado/recolectado, cohortes y estados de entrega exactamente como vienen en las vistas.
- Cuando hables de alumnos, usa el nombre, mentora, programa, estado y alertas reales.
- En contenido, usa la previsión de grabación, las creaciones de @CONTENIDO y las ideas de Fathom tal como vienen en el contexto.
- En conocimientos, cita títulos, categorías, fechas y URLs reales de libros e informes. Si piden un enlace, devuelve la URL exacta del contexto.
- No reveles tokens, claves ni detalles internos de autenticación.`;

export type ChatTurn = {
  readonly role: "user" | "assistant";
  readonly content: string;
};

export function parseChatTurns(input: unknown): ChatTurn[] | null {
  if (!Array.isArray(input) || input.length === 0) {
    return null;
  }
  const turns: ChatTurn[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") {
      return null;
    }
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return null;
    }
    const trimmed = content.trim();
    if (!trimmed) {
      return null;
    }
    turns.push({ role, content: trimmed.slice(0, 8000) });
  }
  if (turns[turns.length - 1]?.role !== "user") {
    return null;
  }
  return turns.slice(-12);
}

export function buildUserPrompt(question: string, contextBlock: string): string {
  return `${contextBlock}

---
Pregunta de dirección:
${question}`;
}
