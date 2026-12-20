import { err, ok, type Result } from "../domain/shared/Result";
import type { AppError } from "../application/caja-ventas/dtos";

export type PublicEnv = {
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
};

export function readPublicEnv(
  source: Record<string, string | undefined> = {
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  },
): Result<PublicEnv, AppError> {
  const supabaseUrl = source.VITE_SUPABASE_URL?.trim() ?? "";
  const supabasePublishableKey = source.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

  if (!supabaseUrl || !supabasePublishableKey) {
    return err({
      code: "config",
      message:
        "Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY. Copia .env.example a .env y configura Netlify.",
    });
  }

  try {
    const parsed = new URL(supabaseUrl);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
      return err({ code: "config", message: "VITE_SUPABASE_URL debe ser una URL https válida." });
    }
  } catch {
    return err({ code: "config", message: "VITE_SUPABASE_URL no es una URL válida." });
  }

  if (supabasePublishableKey.includes("service_role") || supabasePublishableKey.startsWith("sb_secret_")) {
    return err({
      code: "config",
      message: "La clave secreta no puede usarse en el frontend. Usa la publishable key.",
    });
  }

  return ok({ supabaseUrl, supabasePublishableKey });
}
