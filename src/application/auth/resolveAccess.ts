import type { Result } from "../../domain/shared/Result";
import { err, ok } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";
import type { AccessState, AuthGateway, DashboardUserRepository } from "./ports";

export async function resolveAccess(
  auth: AuthGateway,
  users: DashboardUserRepository,
): Promise<Result<AccessState, AppError>> {
  const sessionResult = await auth.getSession();
  if (!sessionResult.ok) {
    return sessionResult;
  }
  if (!sessionResult.value) {
    return ok({ status: "anonymous" });
  }

  const profile = await users.findByUserId(sessionResult.value.userId);
  if (!profile.ok) {
    return profile;
  }
  if (!profile.value || !profile.value.isActive) {
    return ok({ status: "pending", session: sessionResult.value });
  }
  if (profile.value.role !== "ceo" && profile.value.role !== "direccion") {
    return err({ code: "unauthorized", message: "Rol no autorizado para el dashboard." });
  }
  return ok({
    status: "authorized",
    session: sessionResult.value,
    user: profile.value,
  });
}
