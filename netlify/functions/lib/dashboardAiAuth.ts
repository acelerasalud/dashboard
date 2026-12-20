export type DashboardAiRole = "ceo" | "direccion";

export type DashboardAiEnv = {
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
};

const ALLOWED_ROLES: readonly DashboardAiRole[] = ["ceo", "direccion"];

export function extractBearerToken(authorizationHeader: string | null | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }
  const match = authorizationHeader.match(/^Bearer\s+(\S+)\s*$/i);
  const token = match?.[1]?.trim() ?? "";
  return token.length > 0 ? token : null;
}

function runtimeEnv(): Record<string, string | undefined> {
  return typeof process !== "undefined" ? process.env : {};
}

export function isAiGatewayConfigured(
  env: Record<string, string | undefined> = runtimeEnv(),
): boolean {
  return Boolean(env.ANTHROPIC_API_KEY?.trim() || env.ANTHROPIC_BASE_URL?.trim());
}

export function readDashboardAiEnv(
  env: Record<string, string | undefined> = runtimeEnv(),
): DashboardAiEnv | null {
  const supabaseUrl = (env.VITE_SUPABASE_URL ?? env.SUPABASE_URL ?? "").trim();
  const supabaseAnonKey = (
    env.VITE_SUPABASE_ANON_KEY ??
    env.SUPABASE_ANON_KEY ??
    env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    env.SUPABASE_PUBLISHABLE_KEY ??
    ""
  ).trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  if (supabaseAnonKey.includes("service_role") || supabaseAnonKey.startsWith("sb_secret_")) {
    return null;
  }
  return { supabaseUrl, supabaseAnonKey };
}

export function isAllowedDashboardRole(role: unknown): role is DashboardAiRole {
  return typeof role === "string" && (ALLOWED_ROLES as readonly string[]).includes(role);
}

export function jsonError(status: number, error: string, extra?: Record<string, unknown>): Response {
  return Response.json({ error, ...extra }, { status });
}
