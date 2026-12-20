import { readPublicEnv } from "../infrastructure/env";
import { getSupabaseClient } from "../infrastructure/supabase/client";
import { SupabaseAuthGateway, SupabaseDashboardUserRepository } from "../infrastructure/supabase/supabaseAuthGateway";
import { SupabaseCajaVentasRepository } from "../infrastructure/supabase/supabaseCajaVentasRepository";
import { SupabaseAdquisicionRepository } from "../infrastructure/supabase/supabaseAdquisicionRepository";
import { SupabaseEntregaRepository } from "../infrastructure/supabase/supabaseEntregaRepository";
import { SupabaseContenidoRepository } from "../infrastructure/supabase/supabaseContenidoRepository";
import { SupabaseConocimientosRepository } from "../infrastructure/supabase/supabaseConocimientosRepository";
import type { AppError } from "../application/caja-ventas/dtos";
import { err, ok, type Result } from "../domain/shared/Result";

export type AppContainer = {
  readonly auth: SupabaseAuthGateway;
  readonly users: SupabaseDashboardUserRepository;
  readonly cajaVentas: SupabaseCajaVentasRepository;
  readonly adquisicion: SupabaseAdquisicionRepository;
  readonly entrega: SupabaseEntregaRepository;
  readonly contenido: SupabaseContenidoRepository;
  readonly conocimientos: SupabaseConocimientosRepository;
};

export function createContainer(): Result<AppContainer, AppError> {
  const env = readPublicEnv();
  if (!env.ok) {
    return err(env.error);
  }
  const client = getSupabaseClient(env.value);
  return ok({
    auth: new SupabaseAuthGateway(client),
    users: new SupabaseDashboardUserRepository(client),
    cajaVentas: new SupabaseCajaVentasRepository(client),
    adquisicion: new SupabaseAdquisicionRepository(client),
    entrega: new SupabaseEntregaRepository(client),
    contenido: new SupabaseContenidoRepository(client),
    conocimientos: new SupabaseConocimientosRepository(client),
  });
}
