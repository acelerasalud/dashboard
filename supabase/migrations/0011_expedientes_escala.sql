-- =============================================================================
-- Dashboard de Dirección EVO · Migración 0011: expedientes de clientes Escala
-- =============================================================================
-- Tabla nueva, una fila por cliente. No altera tablas, vistas, funciones ni
-- políticas RLS ya existentes. El frontend no aplica esta migración.
-- Puede ejecutarse dos veces sin error.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.delivery_client_dossiers (
  client_id uuid PRIMARY KEY REFERENCES public.delivery_clients(id) ON DELETE CASCADE,
  schema_version text,
  generated_at timestamptz,
  portfolio_status text,
  entry_proposal text,
  goals jsonb,
  history_pillars jsonb,
  metrics jsonb,
  claude_debate jsonb,
  action_checklist jsonb,
  ig_meta_audit jsonb,
  missing_data jsonb,
  claude_debate_url text,
  book_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.delivery_client_dossiers IS
  'Expediente de entrega de un cliente. Una fila por cliente; los bloques JSON se guardan tal cual.';

ALTER TABLE public.delivery_client_dossiers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS delivery_client_dossiers_read_ceo_dir ON public.delivery_client_dossiers;
CREATE POLICY delivery_client_dossiers_read_ceo_dir
  ON public.delivery_client_dossiers
  FOR SELECT
  TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]));

DROP POLICY IF EXISTS delivery_client_dossiers_write_ceo ON public.delivery_client_dossiers;
CREATE POLICY delivery_client_dossiers_write_ceo
  ON public.delivery_client_dossiers
  FOR ALL
  TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role]))
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role]));

REVOKE ALL ON public.delivery_client_dossiers FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_client_dossiers TO authenticated;

DROP TRIGGER IF EXISTS trg_delivery_client_dossiers_updated_at ON public.delivery_client_dossiers;
CREATE TRIGGER trg_delivery_client_dossiers_updated_at
  BEFORE UPDATE ON public.delivery_client_dossiers
  FOR EACH ROW
  EXECUTE FUNCTION internal.set_updated_at();

COMMIT;
