-- =============================================================================
-- Dashboard de Dirección EVO · Migración 0006: Pestaña Adquisición (ZeroChats + Nexus + Fathom)
-- =============================================================================
-- Ya aplicada en producción (proyecto live lwjrvgvdtbvnvlgbknpu). Copia de referencia.
-- Crea:
--   1. public.acquisition_zerochats_followups (leads de ZeroChats a llevar a llamada / seguimiento)
--   2. public.acquisition_call_followups (personas que llegaron a llamada en Nexus y no compraron + Fathom)
--   3. Vistas SECURITY INVOKER:
--      - public.v_acquisition_summary
--      - public.v_acquisition_zerochats
--      - public.v_acquisition_call_followups
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Tabla public.acquisition_zerochats_followups
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.acquisition_zerochats_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zerochats_contact_id text NOT NULL UNIQUE,
  contact_name text NOT NULL,
  instagram_handle text,
  channel text NOT NULL DEFAULT 'instagram',
  last_interaction_at timestamptz NOT NULL,
  tags text[] NOT NULL DEFAULT '{}'::text[],
  conversation_snippet text,
  followup_reason text NOT NULL,
  priority text NOT NULL CHECK (priority IN ('alta', 'media', 'baja')),
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'en_seguimiento', 'agendado', 'descartado')),
  assigned_to text,
  source_url text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_acq_zc_status_priority
  ON public.acquisition_zerochats_followups (status, priority, last_interaction_at DESC);

ALTER TABLE public.acquisition_zerochats_followups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS acq_zc_read_ceo_dir ON public.acquisition_zerochats_followups;
DROP POLICY IF EXISTS acq_zc_insert_ceo ON public.acquisition_zerochats_followups;
DROP POLICY IF EXISTS acq_zc_update_ceo_dir ON public.acquisition_zerochats_followups;
DROP POLICY IF EXISTS acq_zc_delete_ceo ON public.acquisition_zerochats_followups;

CREATE POLICY acq_zc_read_ceo_dir ON public.acquisition_zerochats_followups
  FOR SELECT TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]));

CREATE POLICY acq_zc_insert_ceo ON public.acquisition_zerochats_followups
  FOR INSERT TO authenticated
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role]));

CREATE POLICY acq_zc_update_ceo_dir ON public.acquisition_zerochats_followups
  FOR UPDATE TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]))
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]));

CREATE POLICY acq_zc_delete_ceo ON public.acquisition_zerochats_followups
  FOR DELETE TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role]));

REVOKE ALL ON public.acquisition_zerochats_followups FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.acquisition_zerochats_followups TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Tabla public.acquisition_call_followups
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.acquisition_call_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_call_id uuid REFERENCES public.sales_calls(id) ON DELETE SET NULL,
  nexus_opportunity_id text,
  nexus_contact_id text NOT NULL UNIQUE,
  contact_name text NOT NULL,
  contact_email text,
  contact_phone text,
  funnel public.funnel_type NOT NULL,
  closer_code text REFERENCES public.closers(code) ON DELETE SET NULL,
  call_date date NOT NULL,
  pipeline_stage text,
  call_status text NOT NULL CHECK (call_status IN ('no_compra', 'seguimiento', 'asistida')),
  fathom_recording_id text,
  fathom_url text,
  fathom_summary text,
  main_objection text,
  recommended_followup text,
  priority text NOT NULL CHECK (priority IN ('alta', 'media', 'baja')),
  followup_status text NOT NULL DEFAULT 'pendiente' CHECK (followup_status IN ('pendiente', 'contactado', 'reagendado', 'descartado')),
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_acq_calls_status_priority
  ON public.acquisition_call_followups (followup_status, priority, call_date DESC);

CREATE INDEX IF NOT EXISTS idx_acq_calls_funnel_closer
  ON public.acquisition_call_followups (funnel, closer_code);

CREATE INDEX IF NOT EXISTS idx_acq_calls_sales_call_id
  ON public.acquisition_call_followups (sales_call_id)
  WHERE sales_call_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_acq_calls_closer_code
  ON public.acquisition_call_followups (closer_code)
  WHERE closer_code IS NOT NULL;

ALTER TABLE public.acquisition_call_followups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS acq_calls_read_ceo_dir ON public.acquisition_call_followups;
DROP POLICY IF EXISTS acq_calls_insert_ceo ON public.acquisition_call_followups;
DROP POLICY IF EXISTS acq_calls_update_ceo_dir ON public.acquisition_call_followups;
DROP POLICY IF EXISTS acq_calls_delete_ceo ON public.acquisition_call_followups;

CREATE POLICY acq_calls_read_ceo_dir ON public.acquisition_call_followups
  FOR SELECT TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]));

CREATE POLICY acq_calls_insert_ceo ON public.acquisition_call_followups
  FOR INSERT TO authenticated
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role]));

CREATE POLICY acq_calls_update_ceo_dir ON public.acquisition_call_followups
  FOR UPDATE TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]))
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]));

CREATE POLICY acq_calls_delete_ceo ON public.acquisition_call_followups
  FOR DELETE TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role]));

REVOKE ALL ON public.acquisition_call_followups FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.acquisition_call_followups TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Vistas SECURITY INVOKER
-- -----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.v_acquisition_zerochats
WITH (security_invoker = true) AS
SELECT
  z.id,
  z.zerochats_contact_id,
  z.contact_name,
  z.instagram_handle,
  z.channel,
  z.last_interaction_at,
  z.tags,
  z.conversation_snippet,
  z.followup_reason,
  z.priority,
  z.status,
  z.assigned_to,
  z.source_url,
  z.synced_at,
  z.created_at,
  z.updated_at
FROM public.acquisition_zerochats_followups z
ORDER BY
  CASE z.priority WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
  z.last_interaction_at DESC;

REVOKE ALL ON public.v_acquisition_zerochats FROM anon;
GRANT SELECT ON public.v_acquisition_zerochats TO authenticated;

CREATE OR REPLACE VIEW public.v_acquisition_call_followups
WITH (security_invoker = true) AS
SELECT
  c.id,
  c.sales_call_id,
  c.nexus_opportunity_id,
  c.nexus_contact_id,
  c.contact_name,
  c.contact_email,
  c.contact_phone,
  c.funnel,
  c.closer_code,
  COALESCE(cl.display_name, 'Sin asignar') AS closer_name,
  c.call_date,
  c.pipeline_stage,
  c.call_status,
  c.fathom_recording_id,
  c.fathom_url,
  c.fathom_summary,
  c.main_objection,
  c.recommended_followup,
  (c.fathom_recording_id IS NOT NULL) AS has_fathom,
  c.priority,
  c.followup_status,
  c.synced_at,
  c.created_at,
  c.updated_at
FROM public.acquisition_call_followups c
LEFT JOIN public.closers cl ON cl.code = c.closer_code
ORDER BY
  CASE c.priority WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
  c.call_date DESC;

REVOKE ALL ON public.v_acquisition_call_followups FROM anon;
GRANT SELECT ON public.v_acquisition_call_followups TO authenticated;

CREATE OR REPLACE VIEW public.v_acquisition_summary
WITH (security_invoker = true) AS
WITH zc AS (
  SELECT
    COUNT(*)::int AS zerochats_total,
    COUNT(*) FILTER (WHERE status = 'pendiente')::int AS zerochats_pendientes,
    COUNT(*) FILTER (WHERE status = 'en_seguimiento')::int AS zerochats_en_seguimiento,
    COUNT(*) FILTER (WHERE status = 'agendado')::int AS zerochats_agendados,
    COUNT(*) FILTER (WHERE status = 'descartado')::int AS zerochats_descartados,
    COUNT(*) FILTER (WHERE priority = 'alta' AND status IN ('pendiente', 'en_seguimiento'))::int AS zerochats_alta,
    COUNT(*) FILTER (WHERE priority = 'media' AND status IN ('pendiente', 'en_seguimiento'))::int AS zerochats_media,
    COUNT(*) FILTER (WHERE priority = 'baja' AND status IN ('pendiente', 'en_seguimiento'))::int AS zerochats_baja,
    MAX(synced_at) AS zc_last_synced_at
  FROM public.acquisition_zerochats_followups
),
cf AS (
  SELECT
    COUNT(*)::int AS calls_total,
    COUNT(*) FILTER (WHERE followup_status = 'pendiente')::int AS calls_pendientes,
    COUNT(*) FILTER (WHERE followup_status = 'contactado')::int AS calls_contactados,
    COUNT(*) FILTER (WHERE followup_status = 'reagendado')::int AS calls_reagendados,
    COUNT(*) FILTER (WHERE followup_status = 'descartado')::int AS calls_descartados,
    COUNT(*) FILTER (WHERE fathom_recording_id IS NOT NULL)::int AS calls_with_fathom,
    COUNT(*) FILTER (WHERE fathom_recording_id IS NULL)::int AS calls_without_fathom,
    COUNT(*) FILTER (WHERE priority = 'alta' AND followup_status IN ('pendiente', 'contactado'))::int AS calls_alta,
    COUNT(*) FILTER (WHERE priority = 'media' AND followup_status IN ('pendiente', 'contactado'))::int AS calls_media,
    COUNT(*) FILTER (WHERE priority = 'baja' AND followup_status IN ('pendiente', 'contactado'))::int AS calls_baja,
    MAX(synced_at) AS cf_last_synced_at
  FROM public.acquisition_call_followups
),
by_funnel AS (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'funnel', funnel::text,
        'total', total,
        'pendientes', pendientes,
        'with_fathom', with_fathom
      )
      ORDER BY total DESC, funnel::text
    ),
    '[]'::jsonb
  ) AS calls_by_funnel
  FROM (
    SELECT
      funnel,
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE followup_status = 'pendiente')::int AS pendientes,
      COUNT(*) FILTER (WHERE fathom_recording_id IS NOT NULL)::int AS with_fathom
    FROM public.acquisition_call_followups
    GROUP BY funnel
  ) f
),
by_closer AS (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'closer_code', COALESCE(closer_code, 'sin_asignar'),
        'closer_name', closer_name,
        'total', total,
        'pendientes', pendientes,
        'with_fathom', with_fathom
      )
      ORDER BY total DESC, closer_name
    ),
    '[]'::jsonb
  ) AS calls_by_closer
  FROM (
    SELECT
      c.closer_code,
      COALESCE(cl.display_name, 'Sin asignar') AS closer_name,
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE c.followup_status = 'pendiente')::int AS pendientes,
      COUNT(*) FILTER (WHERE c.fathom_recording_id IS NOT NULL)::int AS with_fathom
    FROM public.acquisition_call_followups c
    LEFT JOIN public.closers cl ON cl.code = c.closer_code
    GROUP BY c.closer_code, cl.display_name
  ) cl_agg
)
SELECT
  zc.zerochats_total,
  zc.zerochats_pendientes,
  zc.zerochats_en_seguimiento,
  zc.zerochats_agendados,
  zc.zerochats_descartados,
  zc.zerochats_alta,
  zc.zerochats_media,
  zc.zerochats_baja,
  cf.calls_total,
  cf.calls_pendientes,
  cf.calls_contactados,
  cf.calls_reagendados,
  cf.calls_descartados,
  cf.calls_with_fathom,
  cf.calls_without_fathom,
  cf.calls_alta,
  cf.calls_media,
  cf.calls_baja,
  by_funnel.calls_by_funnel,
  by_closer.calls_by_closer,
  GREATEST(zc.zc_last_synced_at, cf.cf_last_synced_at) AS last_synced_at
FROM zc, cf, by_funnel, by_closer;

REVOKE ALL ON public.v_acquisition_summary FROM anon;
GRANT SELECT ON public.v_acquisition_summary TO authenticated;

COMMIT;
