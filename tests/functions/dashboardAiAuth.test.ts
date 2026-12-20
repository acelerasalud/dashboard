import { describe, expect, it } from "vitest";
import handler from "../../netlify/functions/dashboard-ai-chat";
import {
  extractBearerToken,
  isAiGatewayConfigured,
  isAllowedDashboardRole,
  readDashboardAiEnv,
} from "../../netlify/functions/lib/dashboardAiAuth";

describe("dashboard AI authorization", () => {
  it("exige un Bearer token válido", () => {
    expect(extractBearerToken(null)).toBeNull();
    expect(extractBearerToken("")).toBeNull();
    expect(extractBearerToken("Basic abc")).toBeNull();
    expect(extractBearerToken("Bearer")).toBeNull();
    expect(extractBearerToken("Bearer token-123")).toBe("token-123");
  });

  it("acepta solo roles ceo y direccion", () => {
    expect(isAllowedDashboardRole("ceo")).toBe(true);
    expect(isAllowedDashboardRole("direccion")).toBe(true);
    expect(isAllowedDashboardRole("mentor")).toBe(false);
    expect(isAllowedDashboardRole(null)).toBe(false);
  });

  it("lee URL y anon key sin aceptar service role", () => {
    expect(
      readDashboardAiEnv({
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "anon-key",
      }),
    ).toEqual({
      supabaseUrl: "https://example.supabase.co",
      supabaseAnonKey: "anon-key",
    });
    expect(
      readDashboardAiEnv({
        SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo",
      }),
    ).toEqual({
      supabaseUrl: "https://example.supabase.co",
      supabaseAnonKey: "sb_publishable_demo",
    });
    expect(
      readDashboardAiEnv({
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "service_role_secret",
      }),
    ).toBeNull();
  });

  it("detecta si falta AI Gateway y la clave de Anthropic", () => {
    expect(isAiGatewayConfigured({})).toBe(false);
    expect(isAiGatewayConfigured({ ANTHROPIC_BASE_URL: "https://gateway.example" })).toBe(true);
    expect(isAiGatewayConfigured({ ANTHROPIC_API_KEY: "sk-ant" })).toBe(true);
  });

  it("devuelve 401 si falta Authorization", async () => {
    const response = await handler(
      new Request("http://localhost/api/dashboard-ai-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content: "Hola" }] }),
      }),
    );
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringContaining("Authorization"),
    });
  });
});
