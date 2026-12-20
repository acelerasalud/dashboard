import type { AuthGateway, AuthSession, DashboardUserRepository } from "../../application/auth/ports";
import type { AppError } from "../../application/caja-ventas/dtos";
import type { DashboardUser } from "../../domain/caja-ventas/entities";
import { err, ok, type Result } from "../../domain/shared/Result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromMapping, fromPostgrest, fromUnknown } from "./errors";
import { mapDashboardUser } from "./mappers";

function toSession(userId: string | undefined, email: string | undefined): AuthSession | null {
  if (!userId || !email) {
    return null;
  }
  return { userId, email };
}

export class SupabaseAuthGateway implements AuthGateway {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async getSession(): Promise<Result<AuthSession | null, AppError>> {
    const { data, error } = await this.client.auth.getSession();
    if (error) {
      return err(fromUnknown(error, "No se pudo leer la sesión."));
    }
    const session = data.session;
    return ok(toSession(session?.user.id, session?.user.email ?? undefined));
  }

  async getAccessToken(): Promise<Result<string | null, AppError>> {
    const { data, error } = await this.client.auth.getSession();
    if (error) {
      return err(fromUnknown(error, "No se pudo leer el token de sesión."));
    }
    return ok(data.session?.access_token ?? null);
  }

  async signInWithPassword(email: string, password: string): Promise<Result<AuthSession, AppError>> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) {
      return err({ code: "unauthorized", message: error.message });
    }
    const session = toSession(data.user?.id, data.user?.email ?? undefined);
    if (!session) {
      return err({ code: "unauthorized", message: "La sesión no devolvió un usuario válido." });
    }
    return ok(session);
  }

  async sendMagicLink(email: string): Promise<Result<void, AppError>> {
    const redirectTo = window.location.origin;
    const { error } = await this.client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
    });
    if (error) {
      return err({ code: "unauthorized", message: error.message });
    }
    return ok(undefined);
  }

  async signOut(): Promise<Result<void, AppError>> {
    const { error } = await this.client.auth.signOut();
    if (error) {
      return err(fromUnknown(error, "No se pudo cerrar la sesión."));
    }
    return ok(undefined);
  }

  onAuthChange(listener: () => void): () => void {
    const { data } = this.client.auth.onAuthStateChange(() => {
      listener();
    });
    return () => data.subscription.unsubscribe();
  }
}

export class SupabaseDashboardUserRepository implements DashboardUserRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async findByUserId(userId: string): Promise<Result<DashboardUser | null, AppError>> {
    const { data, error } = await this.client
      .from("dashboard_users")
      .select("user_id, email, full_name, role, is_active")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      return err(fromPostgrest(error.message, error.code));
    }
    if (!data) {
      return ok(null);
    }
    const mapped = mapDashboardUser(data);
    return mapped.ok ? ok(mapped.value) : err(fromMapping(mapped.error));
  }
}
