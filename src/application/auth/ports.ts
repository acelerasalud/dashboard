import type { DashboardUser } from "../../domain/caja-ventas/entities";
import type { Result } from "../../domain/shared/Result";
import type { AppError } from "../caja-ventas/dtos";

export type AuthSession = {
  readonly userId: string;
  readonly email: string;
};

export type AccessState =
  | { readonly status: "anonymous" }
  | { readonly status: "pending"; readonly session: AuthSession }
  | { readonly status: "authorized"; readonly session: AuthSession; readonly user: DashboardUser };

export interface AuthGateway {
  getSession(): Promise<Result<AuthSession | null, AppError>>;
  getAccessToken(): Promise<Result<string | null, AppError>>;
  signInWithPassword(email: string, password: string): Promise<Result<AuthSession, AppError>>;
  sendMagicLink(email: string): Promise<Result<void, AppError>>;
  signOut(): Promise<Result<void, AppError>>;
  onAuthChange(listener: () => void): () => void;
}

export interface DashboardUserRepository {
  findByUserId(userId: string): Promise<Result<DashboardUser | null, AppError>>;
}
