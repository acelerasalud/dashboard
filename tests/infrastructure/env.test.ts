import { describe, expect, it } from "vitest";
import { readPublicEnv } from "../../src/infrastructure/env";

describe("readPublicEnv", () => {
  it("falla si faltan variables", () => {
    const result = readPublicEnv({});
    expect(result.ok).toBe(false);
  });

  it("rechaza una secret key", () => {
    const result = readPublicEnv({
      VITE_SUPABASE_URL: "https://example.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_secret_nope",
    });
    expect(result.ok).toBe(false);
  });

  it("acepta URL y publishable key", () => {
    const result = readPublicEnv({
      VITE_SUPABASE_URL: "https://example.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_ok",
    });
    expect(result.ok).toBe(true);
  });
});
