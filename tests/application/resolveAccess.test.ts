import { describe, expect, it } from "vitest";
import { resolveAccess } from "../../src/application/auth/resolveAccess";
import type { AuthGateway, DashboardUserRepository } from "../../src/application/auth/ports";
import { ok } from "../../src/domain/shared/Result";

const auth = (session: { userId: string; email: string } | null): AuthGateway => ({
  async getSession() {
    return ok(session);
  },
  async getAccessToken() {
    return ok(session ? "token" : null);
  },
  async signInWithPassword() {
    return ok({ userId: "1", email: "a@b.c" });
  },
  async sendMagicLink() {
    return ok(undefined);
  },
  async signOut() {
    return ok(undefined);
  },
  onAuthChange() {
    return () => undefined;
  },
});

describe("resolveAccess", () => {
  it("devuelve anonymous sin sesión", async () => {
    const users: DashboardUserRepository = { async findByUserId() { return ok(null); } };
    const result = await resolveAccess(auth(null), users);
    expect(result.ok && result.value.status).toBe("anonymous");
  });

  it("marca acceso pendiente si no hay fila activa", async () => {
    const users: DashboardUserRepository = { async findByUserId() { return ok(null); } };
    const result = await resolveAccess(auth({ userId: "1", email: "nuevo@evo.test" }), users);
    expect(result.ok && result.value.status).toBe("pending");
  });

  it("autoriza ceo activo", async () => {
    const users: DashboardUserRepository = {
      async findByUserId() {
        return ok({
          userId: "1",
          email: "alex@alexgarlo.com",
          fullName: "Alex Garlo",
          role: "ceo",
          isActive: true,
        });
      },
    };
    const result = await resolveAccess(auth({ userId: "1", email: "alex@alexgarlo.com" }), users);
    expect(result.ok && result.value.status).toBe("authorized");
  });
});
