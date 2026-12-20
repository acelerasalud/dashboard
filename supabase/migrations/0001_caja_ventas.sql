-- =============================================================================
-- Dashboard de Dirección EVO · Migración 0001: Control de caja y ventas
-- =============================================================================
-- Arquitectura: Supabase (PostgreSQL 15+) + Netlify + GitHub
-- Alcance: Pestaña 2 (Control de caja y ventas) con sus 7 subpestañas:
--   1. Cerrado (conciliación Excel CUENTAS)
--   2. VSL
--   3. Social Media Funnel
--   4. Webinar
--   5. Back-end
--   6. CASH atrasado
--   7. Balance 100k (incluye Resumen global, mix por embudo y ROAS)
--
-- Principios aplicados:
--   - Idempotente (seguro de re-ejecutar).
--   - RLS activado en TODAS las tablas de public (roles: ceo, direccion).
--   - Autorización mediante tabla dashboard_users + app_metadata (NUNCA user_metadata).
--   - Vistas con security_invoker = true (Postgres 15+) para respetar RLS.
--   - Reglas contables obligatorias integradas en el esquema:
--       * Cero doble conteo (is_internal_payout excluye payouts Stripe/Hotmart a Wio).
--       * Separación estricta de Cash nuevo vs Cash atrasado (is_delayed_cash).
--       * Facturado USD (Nexus) separado de Cash Collected confirmado.
--       * Saldos pendientes separados de Previsión de dinero nuevo.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Esquema interno (no expuesto por PostgREST) para utilidades de seguridad
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS internal;
REVOKE ALL ON SCHEMA internal FROM PUBLIC;
GRANT USAGE ON SCHEMA internal TO authenticated;

-- -----------------------------------------------------------------------------
-- 1. Tipos enumerados (idempotentes)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'dashboard_role' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.dashboard_role AS ENUM ('ceo', 'direccion');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'week_code' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.week_code AS ENUM ('S1', 'S2', 'S3', 'S4', 'S5', 'SF');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'funnel_type' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.funnel_type AS ENUM ('vsl', 'social', 'webinar', 'backend', 'other');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_platform' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.payment_platform AS ENUM ('stripe', 'hotmart', 'wio', 'sequra');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'currency_code' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.currency_code AS ENUM ('EUR', 'USD');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'badge_tone' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.badge_tone AS ENUM ('success', 'warning', 'danger', 'neutral', 'info');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'reconciliation_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.reconciliation_status AS ENUM (
      'encaja',
      'parcial',
      'solo_reserva',
      'sin_cobro',
      'baja',
      'mes_anterior_p7',
      'comprometido',
      'diferido'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'funnel_op_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.funnel_op_status AS ENUM (
      'cerrado',
      'cerrado_parcial',
      'cerrado_reserva',
      'cerrado_comprometido',
      'no_compra',
      'cancelada',
      'seguimiento',
      'showed_sin_resultado',
      'agendada',
      'sin_confirmar'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'subtab_code' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.subtab_code AS ENUM (
      'cerrado',
      'vsl',
      'social',
      'webinar',
      'backend',
      'cash_atrasado',
      'balance_100k'
    );
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Trigger genérico para updated_at
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION internal.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Core: Usuarios autorizados, Catálogo de fuentes, Closers y Auditoría
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dashboard_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role public.dashboard_role NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Función de autorización en esquema no expuesto (internal).
-- Verifica siempre auth.uid() y consulta dashboard_users (fuente inmediata)
-- con respaldo en app_metadata (NUNCA user_metadata).
CREATE OR REPLACE FUNCTION internal.has_role(allowed_roles public.dashboard_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    (SELECT auth.uid()) IS NOT NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.dashboard_users du
        WHERE du.user_id = (SELECT auth.uid())
          AND du.is_active = true
          AND du.role = ANY(allowed_roles)
      )
      OR (
        ((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') IS NOT NULL
        AND ((SELECT auth.jwt()) -> 'app_metadata' ->> 'role')::public.dashboard_role = ANY(allowed_roles)
      )
    );
$$;

REVOKE ALL ON FUNCTION internal.has_role(public.dashboard_role[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION internal.has_role(public.dashboard_role[]) TO authenticated;

CREATE TABLE IF NOT EXISTS public.data_sources (
  code text PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('excel', 'crm', 'ads', 'payments', 'triangulation')),
  external_identifier text,
  connection_status text NOT NULL DEFAULT 'connected'
    CHECK (connection_status IN ('connected', 'disconnected', 'manual_email', 'degraded')),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  status_note text,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.closers (
  code text PRIMARY KEY,
  display_name text NOT NULL,
  full_name text NOT NULL,
  nexus_user_id text UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ingestion_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL CHECK (month_key ~ '^[0-9]{4}-[0-9]{2}$'),
  triggered_by text NOT NULL DEFAULT 'scheduled_sync',
  status text NOT NULL CHECK (status IN ('running', 'success', 'partial', 'failed')),
  cutoff_label text,
  sources_checked jsonb NOT NULL DEFAULT '[]'::jsonb,
  records_processed integer NOT NULL DEFAULT 0 CHECK (records_processed >= 0),
  discrepancies_found integer NOT NULL DEFAULT 0 CHECK (discrepancies_found >= 0),
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  error_message text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

-- -----------------------------------------------------------------------------
-- 4. Calendario comercial: Meses y Semanas
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reporting_months (
  month_key text PRIMARY KEY CHECK (month_key ~ '^[0-9]{4}-[0-9]{2}$'),
  label text NOT NULL,                       -- ej. 'Diciembre 2026'
  short_label text NOT NULL,                 -- ej. 'dic'
  all_label text NOT NULL,                   -- ej. 'Todo el mes (1–20 dic)'
  cutoff_at timestamptz,
  cutoff_label text,                         -- ej. 'Corte domingo 20-12-2026 · hora Dubái (UTC+4)'
  goal_usd numeric(12,2) NOT NULL DEFAULT 100000.00 CHECK (goal_usd > 0),
  weekly_goal_usd numeric(12,2) NOT NULL DEFAULT 25000.00 CHECK (weekly_goal_usd > 0),
  fx_eur_usd numeric(10,6) NOT NULL DEFAULT 1.080000 CHECK (fx_eur_usd > 0),
  days_remaining integer NOT NULL DEFAULT 0 CHECK (days_remaining >= 0),
  excel_file_id text NOT NULL DEFAULT '1QiIdSNkwgnKajKRLXOxx5pgYoXhCVUvc9Qgb6fj1Yj4',
  excel_tab_name text,                       -- ej. 'DIC'
  verification_summary text,                 -- nota positiva de fuentes verificadas
  limitation_summary text,                   -- alerta de fuentes desconectadas/incompletas
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reporting_weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  week_code public.week_code NOT NULL,
  label text NOT NULL,                       -- ej. 'S1 · 1–6 dic'
  group_label text NOT NULL,                 -- ej. 'S4 · 21–27 dic (previsión)'
  start_date date,
  end_date date,
  is_forecast boolean NOT NULL DEFAULT false,
  goal_usd numeric(12,2) NOT NULL DEFAULT 25000.00 CHECK (goal_usd >= 0),
  sort_order smallint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (month_key, week_code),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

-- -----------------------------------------------------------------------------
-- 5. Pagos confirmados (Fuente única de verdad del Cash Collected)
--    Alimenta conciliación, embudos, Balance 100k y subpestaña 6 (CASH atrasado)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.verified_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  week_code public.week_code NOT NULL,
  payment_date date NOT NULL,
  platform public.payment_platform NOT NULL,
  external_payment_id text,                  -- ej. 'HP2866686756', 'pi_...', id correo Wio
  dedupe_key text NOT NULL UNIQUE,           -- clave determinista anti-duplicado
  -- Regla cero doble conteo: payouts de Stripe o Hotmart entrando en Wio se marcan aquí
  -- y quedan excluidos automáticamente de todas las vistas y sumatorios.
  is_internal_payout boolean NOT NULL DEFAULT false,
  -- Doble cobro pendiente de devolución (no computa como cash real).
  is_duplicate_refund_pending boolean NOT NULL DEFAULT false,
  client_name text NOT NULL,
  program_name text,                         -- ej. 'Acelera', 'Escala'
  nexus_opportunity_id text,
  nexus_id_note text,                        -- ej. 'sin opp VENTA en Nexus'
  funnel public.funnel_type NOT NULL DEFAULT 'other',
  closer_code text REFERENCES public.closers(code),
  closer_label text,
  original_close_date date,
  original_close_month text CHECK (original_close_month IS NULL OR original_close_month ~ '^[0-9]{4}-[0-9]{2}$'),
  -- Separación estricta de Cash nuevo vs Cash atrasado (mes de cierre < mes de cobro)
  is_delayed_cash boolean GENERATED ALWAYS AS (
    original_close_month IS NOT NULL AND original_close_month < month_key
  ) STORED,
  gross_amount numeric(12,2) NOT NULL CHECK (gross_amount >= 0),
  net_amount numeric(12,2) CHECK (net_amount IS NULL OR net_amount >= 0),
  currency public.currency_code NOT NULL,
  amount_eur numeric(12,2) NOT NULL CHECK (amount_eur >= 0),
  amount_usd numeric(12,2) NOT NULL CHECK (amount_usd >= 0),
  fx_rate_used numeric(10,6) CHECK (fx_rate_used IS NULL OR fx_rate_used > 0),
  verification_source text NOT NULL,         -- ej. 'stripe_api', 'hotmart_gmail', 'wio_gmail'
  reference_note text,                       -- ej. '4.047,84 USD', '4.994,31 € netos'
  raw_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ingestion_run_id uuid REFERENCES public.ingestion_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 6. Subpestaña 1: Cerrado (Conciliación con Excel CUENTAS)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cerrado_reconciliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  week_code public.week_code NOT NULL,
  in_excel boolean NOT NULL DEFAULT true,
  excel_row_num integer,
  excel_raw_name text,                       -- nombre literal en Excel CUENTAS
  client_name text NOT NULL,                 -- nombre real normalizado
  funnel public.funnel_type NOT NULL DEFAULT 'other',
  funnel_label text,                         -- ej. 'Social/Evento', 'Social/Web'
  closer_code text REFERENCES public.closers(code),
  closer_label text,
  sale_date date,
  sale_date_label text,                      -- ej. '02-12', 'Febrero', 'Sin fecha'
  excel_received_eur numeric(12,2),
  excel_billed_eur numeric(12,2),
  excel_billed_label text,                   -- para celdas no numéricas como 'Febrero'
  real_received_eur numeric(12,2) NOT NULL DEFAULT 0 CHECK (real_received_eur >= 0),
  real_received_usd numeric(12,2) NOT NULL DEFAULT 0 CHECK (real_received_usd >= 0),
  billed_eur numeric(12,2) NOT NULL DEFAULT 0 CHECK (billed_eur >= 0),
  billed_usd numeric(12,2) NOT NULL DEFAULT 0 CHECK (billed_usd >= 0),
  pending_balance_eur numeric(12,2) NOT NULL DEFAULT 0 CHECK (pending_balance_eur >= 0),
  reconciliation_status public.reconciliation_status NOT NULL,
  status_badge_tone public.badge_tone NOT NULL,
  status_label text NOT NULL,                -- ej. 'Encaja', 'Nov → P7', 'Dif. 188,63 €'
  moved_to_delayed_cash boolean NOT NULL DEFAULT false,
  nexus_opportunity_id text,
  verification_note text,
  outside_excel_alert boolean NOT NULL DEFAULT false,
  ingestion_run_id uuid REFERENCES public.ingestion_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 7. Subpestañas 2, 3 y 4: Inversión y métricas semanales de Meta Ads vía Nexus
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meta_ads_weekly_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  week_code public.week_code NOT NULL CHECK (week_code <> 'SF'),
  funnel public.funnel_type NOT NULL CHECK (funnel IN ('vsl', 'social', 'webinar')),
  ad_account_id text NOT NULL DEFAULT 'act_714887977831115',
  campaign_prefix text NOT NULL,             -- ej. 'VSLF_EVO_ESP_*', 'SF_EVO_ESP_*', 'WF_EVO_ESP_*'
  campaign_summary text,                     -- ej. '4 campañas 🟢 SF_EVO_ESP_*'
  campaign_count integer NOT NULL DEFAULT 0 CHECK (campaign_count >= 0),
  spend numeric(12,2) NOT NULL DEFAULT 0 CHECK (spend >= 0),
  currency public.currency_code NOT NULL DEFAULT 'EUR',
  currency_confirmed boolean NOT NULL DEFAULT false,
  clicks integer NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  impressions bigint NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  cpc numeric(10,4) CHECK (cpc IS NULL OR cpc >= 0),
  ctr numeric(8,4) CHECK (ctr IS NULL OR ctr >= 0),
  nexus_opportunities_count integer NOT NULL DEFAULT 0 CHECK (nexus_opportunities_count >= 0),
  meta_leads_count integer CHECK (meta_leads_count IS NULL OR meta_leads_count >= 0),
  zerochats_active_leads integer CHECK (zerochats_active_leads IS NULL OR zerochats_active_leads >= 0),
  raw_campaigns jsonb NOT NULL DEFAULT '[]'::jsonb,
  ingestion_run_id uuid REFERENCES public.ingestion_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (month_key, week_code, funnel)
);

-- -----------------------------------------------------------------------------
-- 8. Subpestañas 2, 3, 4 y 5: Operaciones comerciales por embudo y Back-end
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.funnel_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  week_code public.week_code NOT NULL,
  funnel public.funnel_type NOT NULL CHECK (funnel IN ('vsl', 'social', 'webinar', 'backend')),
  nexus_opportunity_id text,
  nexus_pipeline_id text,
  client_name text NOT NULL,
  closer_code text REFERENCES public.closers(code),
  closer_label text,
  operation_date date,
  operation_date_label text,                 -- ej. 'lun 21-12 · 12:00 Dubái'
  operation_type text,                       -- ej. 'Ascensión Escala', 'Renovación Escala', 'Venta nueva'
  stage_status public.funnel_op_status NOT NULL,
  status_label text NOT NULL,                -- ej. 'Cerrado', 'Cerrado 1.er plazo', 'Llamada agendada'
  status_badge_tone public.badge_tone NOT NULL,
  cash_new_eur numeric(12,2) NOT NULL DEFAULT 0 CHECK (cash_new_eur >= 0),
  cash_new_usd numeric(12,2) NOT NULL DEFAULT 0 CHECK (cash_new_usd >= 0),
  billed_eur numeric(12,2) NOT NULL DEFAULT 0 CHECK (billed_eur >= 0),
  billed_usd numeric(12,2) NOT NULL DEFAULT 0 CHECK (billed_usd >= 0),
  -- Bajas con reserva cobrada no computan como cash nuevo del embudo
  excluded_from_funnel_cash boolean NOT NULL DEFAULT false,
  excluded_cash_note_eur numeric(12,2) CHECK (excluded_cash_note_eur IS NULL OR excluded_cash_note_eur >= 0),
  source_tag text,                           -- ej. 'webinar09.12'
  note text,
  ingestion_run_id uuid REFERENCES public.ingestion_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 9. Subpestaña 5 (Back-end): Control de renovaciones abiertas y caducadas
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.backend_renewals_watch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  client_name text NOT NULL,
  nexus_opportunity_id text,
  program_name text,
  renewal_status text NOT NULL CHECK (renewal_status IN ('abierta', 'caducada', 'propuesta_enviada', 'renovada', 'baja')),
  expiry_date date,
  expected_ticket_eur numeric(12,2) NOT NULL DEFAULT 2500.00 CHECK (expected_ticket_eur >= 0),
  close_probability numeric(5,4) NOT NULL DEFAULT 0.3000 CHECK (close_probability >= 0 AND close_probability <= 1),
  note text,
  ingestion_run_id uuid REFERENCES public.ingestion_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 10. Subpestaña 7 (Balance 100k): Saldos pendientes de ventas ya cerradas
--     (Regla contable: SIEMPRE separados del potencial de dinero nuevo)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pending_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  client_name text NOT NULL,
  nexus_opportunity_id text,
  funnel public.funnel_type NOT NULL DEFAULT 'other',
  closer_code text REFERENCES public.closers(code),
  pending_eur numeric(12,2) NOT NULL CHECK (pending_eur >= 0),
  pending_usd numeric(12,2) CHECK (pending_usd IS NULL OR pending_usd >= 0),
  due_date date,
  due_label text,                            -- ej. 'vence 24-12'
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'parcial', 'cobrado', 'incobrable')),
  note text,
  ingestion_run_id uuid REFERENCES public.ingestion_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 11. Subpestaña 7 (Balance 100k): Previsión de dinero nuevo (Calendar / Seguimiento / Webinar)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.balance_100k_projections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  week_code public.week_code NOT NULL,
  category text NOT NULL CHECK (category IN (
    'llamadas_agendadas',
    'seguimiento_nexus',
    'renovaciones_caducadas',
    'webinar_leads',
    'otro'
  )),
  label text NOT NULL,
  unit_count integer NOT NULL DEFAULT 0 CHECK (unit_count >= 0),
  close_rate numeric(5,4) NOT NULL DEFAULT 0.3000 CHECK (close_rate >= 0 AND close_rate <= 1),
  avg_ticket_usd numeric(12,2) NOT NULL DEFAULT 4500.00 CHECK (avg_ticket_usd >= 0),
  projected_usd numeric(12,2) NOT NULL CHECK (projected_usd >= 0),
  detail_note text,
  ingestion_run_id uuid REFERENCES public.ingestion_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (month_key, week_code, category, label)
);

-- -----------------------------------------------------------------------------
-- 12. Notas de conciliación, alertas fuera del Excel y avisos por subpestaña
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.period_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  subtab public.subtab_code NOT NULL,
  note_type text NOT NULL DEFAULT 'note' CHECK (note_type IN ('note', 'warning', 'outside_excel', 'limitation', 'verification')),
  title text,
  body text NOT NULL,
  sort_order smallint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 13. Índices de rendimiento (FKs + filtros frecuentes por mes, semana y embudo)
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_reporting_weeks_month_sort
  ON public.reporting_weeks (month_key, sort_order);

CREATE INDEX IF NOT EXISTS idx_ingestion_runs_month_started
  ON public.ingestion_runs (month_key, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_verified_payments_month_week
  ON public.verified_payments (month_key, week_code);

CREATE INDEX IF NOT EXISTS idx_verified_payments_valid_cash
  ON public.verified_payments (month_key, is_delayed_cash, funnel, week_code)
  WHERE is_internal_payout = false AND is_duplicate_refund_pending = false;

CREATE INDEX IF NOT EXISTS idx_verified_payments_nexus_opp
  ON public.verified_payments (nexus_opportunity_id)
  WHERE nexus_opportunity_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_verified_payments_closer
  ON public.verified_payments (closer_code)
  WHERE closer_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cerrado_month_week_status
  ON public.cerrado_reconciliations (month_key, week_code, reconciliation_status);

CREATE INDEX IF NOT EXISTS idx_cerrado_closer
  ON public.cerrado_reconciliations (closer_code)
  WHERE closer_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_meta_ads_month_funnel_week
  ON public.meta_ads_weekly_metrics (month_key, funnel, week_code);

CREATE INDEX IF NOT EXISTS idx_funnel_ops_month_funnel_week
  ON public.funnel_operations (month_key, funnel, week_code);

CREATE INDEX IF NOT EXISTS idx_funnel_ops_closer
  ON public.funnel_operations (closer_code)
  WHERE closer_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_backend_renewals_month_status
  ON public.backend_renewals_watch (month_key, renewal_status);

CREATE INDEX IF NOT EXISTS idx_pending_balances_month_status
  ON public.pending_balances (month_key, status);

CREATE INDEX IF NOT EXISTS idx_balance_proj_month_week
  ON public.balance_100k_projections (month_key, week_code);

CREATE INDEX IF NOT EXISTS idx_period_notes_month_subtab
  ON public.period_notes (month_key, subtab, sort_order);

-- -----------------------------------------------------------------------------
-- 14. Triggers updated_at (idempotentes)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'dashboard_users',
    'data_sources',
    'closers',
    'reporting_months',
    'reporting_weeks',
    'verified_payments',
    'cerrado_reconciliations',
    'meta_ads_weekly_metrics',
    'funnel_operations',
    'backend_renewals_watch',
    'pending_balances',
    'balance_100k_projections',
    'period_notes'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION internal.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 15. Row-Level Security (RLS) en TODAS las tablas de public
--     - ceo: lectura y escritura completa
--     - direccion: solo lectura en Control de caja y ventas
--     - service_role: bypasea RLS para procesos de ingesta automática
-- -----------------------------------------------------------------------------
ALTER TABLE public.dashboard_users          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_sources             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.closers                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_runs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reporting_months         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reporting_weeks          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_payments        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cerrado_reconciliations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meta_ads_weekly_metrics  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.funnel_operations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backend_renewals_watch   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_balances         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.balance_100k_projections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.period_notes             ENABLE ROW LEVEL SECURITY;

-- dashboard_users: cada usuario ve su propio perfil; ceo gestiona todos
DROP POLICY IF EXISTS dashboard_users_select ON public.dashboard_users;
CREATE POLICY dashboard_users_select
  ON public.dashboard_users FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR internal.has_role(ARRAY['ceo']::public.dashboard_role[])
  );

DROP POLICY IF EXISTS dashboard_users_ceo_write ON public.dashboard_users;
CREATE POLICY dashboard_users_ceo_write
  ON public.dashboard_users FOR ALL
  TO authenticated
  USING (internal.has_role(ARRAY['ceo']::public.dashboard_role[]))
  WITH CHECK (internal.has_role(ARRAY['ceo']::public.dashboard_role[]));

-- Resto de tablas de Control de caja y ventas:
-- SELECT para ceo y direccion; INSERT/UPDATE/DELETE exclusivo de ceo
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'data_sources',
    'closers',
    'ingestion_runs',
    'reporting_months',
    'reporting_weeks',
    'verified_payments',
    'cerrado_reconciliations',
    'meta_ads_weekly_metrics',
    'funnel_operations',
    'backend_renewals_watch',
    'pending_balances',
    'balance_100k_projections',
    'period_notes'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_read_ceo_dir ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_read_ceo_dir ON public.%I FOR SELECT TO authenticated USING (internal.has_role(ARRAY[''ceo'', ''direccion'']::public.dashboard_role[]));',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_write_ceo ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_write_ceo ON public.%I FOR ALL TO authenticated USING (internal.has_role(ARRAY[''ceo'']::public.dashboard_role[])) WITH CHECK (internal.has_role(ARRAY[''ceo'']::public.dashboard_role[]));',
      t, t
    );
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 16. Vistas analíticas (Postgres 15+ security_invoker = true para respetar RLS)
-- -----------------------------------------------------------------------------

-- 16.1 KPIs de Subpestaña 1: Cerrado (por mes y semana)
CREATE OR REPLACE VIEW public.v_cerrado_kpis
WITH (security_invoker = true) AS
SELECT
  month_key,
  week_code,
  COUNT(*) AS total_rows,
  COUNT(*) FILTER (WHERE reconciliation_status = 'encaja') AS rows_encaja,
  COUNT(*) FILTER (WHERE reconciliation_status IN ('sin_cobro', 'baja')) AS rows_alert,
  COALESCE(SUM(excel_received_eur) FILTER (WHERE in_excel = true), 0)::numeric(12,2) AS excel_received_eur,
  COALESCE(SUM(excel_billed_eur) FILTER (WHERE in_excel = true), 0)::numeric(12,2) AS excel_billed_eur,
  COALESCE(SUM(real_received_eur) FILTER (WHERE moved_to_delayed_cash = false), 0)::numeric(12,2) AS real_received_current_month_eur,
  COALESCE(SUM(real_received_usd) FILTER (WHERE moved_to_delayed_cash = false), 0)::numeric(12,2) AS real_received_current_month_usd,
  COALESCE(SUM(excel_received_eur) FILTER (WHERE moved_to_delayed_cash = true), 0)::numeric(12,2) AS excel_prev_month_colados_eur,
  COALESCE(SUM(excel_received_eur) FILTER (WHERE reconciliation_status = 'sin_cobro'), 0)::numeric(12,2) AS sin_cobro_confirmado_eur,
  COALESCE(SUM(billed_eur), 0)::numeric(12,2) AS billed_eur,
  COALESCE(SUM(billed_usd), 0)::numeric(12,2) AS billed_usd
FROM public.cerrado_reconciliations
GROUP BY month_key, week_code;

-- 16.2 Rendimiento por embudo (Subpestañas 2 VSL, 3 Social, 4 Webinar)
-- ROAS real = cash nuevo del embudo / inversión Meta Ads (NUNCA mezcla cash atrasado)
CREATE OR REPLACE VIEW public.v_funnel_performance
WITH (security_invoker = true) AS
WITH ops AS (
  SELECT
    month_key,
    week_code,
    funnel,
    COUNT(*) AS total_operations,
    COUNT(*) FILTER (WHERE stage_status IN ('cerrado', 'cerrado_parcial', 'cerrado_reserva', 'cerrado_comprometido') AND excluded_from_funnel_cash = false) AS active_sales_count,
    COALESCE(SUM(cash_new_eur) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS cash_new_eur,
    COALESCE(SUM(cash_new_usd) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS cash_new_usd,
    COALESCE(SUM(billed_eur) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS billed_eur,
    COALESCE(SUM(billed_usd) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS billed_usd
  FROM public.funnel_operations
  WHERE funnel IN ('vsl', 'social', 'webinar')
  GROUP BY month_key, week_code, funnel
)
SELECT
  COALESCE(m.month_key, o.month_key) AS month_key,
  COALESCE(m.week_code, o.week_code) AS week_code,
  COALESCE(m.funnel, o.funnel) AS funnel,
  COALESCE(m.spend, 0)::numeric(12,2) AS ad_spend,
  COALESCE(m.currency, 'EUR'::public.currency_code) AS ad_currency,
  COALESCE(m.clicks, 0) AS clicks,
  COALESCE(m.impressions, 0) AS impressions,
  m.cpc,
  m.ctr,
  COALESCE(m.nexus_opportunities_count, 0) AS nexus_opportunities_count,
  m.meta_leads_count,
  m.zerochats_active_leads,
  COALESCE(o.total_operations, 0) AS total_operations,
  COALESCE(o.active_sales_count, 0) AS active_sales_count,
  COALESCE(o.cash_new_eur, 0)::numeric(12,2) AS cash_new_eur,
  COALESCE(o.cash_new_usd, 0)::numeric(12,2) AS cash_new_usd,
  COALESCE(o.billed_eur, 0)::numeric(12,2) AS billed_eur,
  COALESCE(o.billed_usd, 0)::numeric(12,2) AS billed_usd,
  CASE
    WHEN COALESCE(m.nexus_opportunities_count, 0) > 0
      THEN ROUND(COALESCE(m.spend, 0) / m.nexus_opportunities_count, 2)
    ELSE NULL
  END AS cpo,
  CASE
    WHEN COALESCE(m.spend, 0) > 0
      THEN ROUND(COALESCE(o.cash_new_eur, 0) / m.spend, 2)
    ELSE NULL
  END AS roas
FROM public.meta_ads_weekly_metrics m
FULL OUTER JOIN ops o
  ON m.month_key = o.month_key
 AND m.week_code = o.week_code
 AND m.funnel = o.funnel;

-- 16.3 Subpestaña 6: CASH atrasado (exclusivamente ventas cerradas en meses anteriores)
CREATE OR REPLACE VIEW public.v_cash_atrasado_detail
WITH (security_invoker = true) AS
SELECT
  id,
  month_key,
  week_code,
  payment_date,
  original_close_date,
  original_close_month,
  client_name,
  program_name,
  nexus_opportunity_id,
  nexus_id_note,
  platform,
  external_payment_id,
  reference_note,
  funnel,
  closer_code,
  COALESCE(closer_label, closer_code, 'Equipo') AS closer_display,
  amount_eur,
  amount_usd
FROM public.verified_payments
WHERE is_delayed_cash = true
  AND is_internal_payout = false
  AND is_duplicate_refund_pending = false;

-- 16.4 Subpestaña 7 (Balance 100k): Consolidado semanal en USD vs objetivo 25.000 USD
CREATE OR REPLACE VIEW public.v_balance_100k_weekly
WITH (security_invoker = true) AS
WITH pay AS (
  SELECT
    month_key,
    week_code,
    COALESCE(SUM(amount_usd) FILTER (WHERE is_delayed_cash = false AND funnel <> 'backend'), 0)::numeric(12,2) AS cash_new_funnels_usd,
    COALESCE(SUM(amount_usd) FILTER (WHERE is_delayed_cash = false AND funnel = 'backend'), 0)::numeric(12,2) AS cash_new_backend_usd,
    COALESCE(SUM(amount_usd) FILTER (WHERE is_delayed_cash = true), 0)::numeric(12,2) AS cash_delayed_usd,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS total_cash_usd
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
  GROUP BY month_key, week_code
),
billed AS (
  SELECT
    month_key,
    week_code,
    COALESCE(SUM(billed_usd) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS billed_usd,
    COUNT(*) FILTER (WHERE stage_status IN ('cerrado', 'cerrado_parcial', 'cerrado_reserva', 'cerrado_comprometido') AND excluded_from_funnel_cash = false) AS sales_count
  FROM public.funnel_operations
  GROUP BY month_key, week_code
),
proj AS (
  SELECT
    month_key,
    week_code,
    COALESCE(SUM(projected_usd) FILTER (WHERE category IN ('llamadas_agendadas', 'webinar_leads')), 0)::numeric(12,2) AS forecast_new_money_usd
  FROM public.balance_100k_projections
  GROUP BY month_key, week_code
)
SELECT
  w.month_key,
  w.week_code,
  w.label AS week_label,
  w.group_label,
  w.is_forecast,
  w.sort_order,
  w.goal_usd AS week_goal_usd,
  COALESCE(p.cash_new_funnels_usd, 0)::numeric(12,2) AS cash_new_funnels_usd,
  COALESCE(p.cash_new_backend_usd, 0)::numeric(12,2) AS cash_new_backend_usd,
  COALESCE(p.cash_delayed_usd, 0)::numeric(12,2) AS cash_delayed_usd,
  CASE
    WHEN w.is_forecast AND COALESCE(p.total_cash_usd, 0) = 0
      THEN COALESCE(pr.forecast_new_money_usd, 0)::numeric(12,2)
    ELSE COALESCE(p.total_cash_usd, 0)::numeric(12,2)
  END AS total_cash_usd,
  (
    CASE
      WHEN w.is_forecast AND COALESCE(p.total_cash_usd, 0) = 0
        THEN COALESCE(pr.forecast_new_money_usd, 0)
      ELSE COALESCE(p.total_cash_usd, 0)
    END - w.goal_usd
  )::numeric(12,2) AS diff_vs_goal_usd,
  CASE
    WHEN w.goal_usd > 0 THEN ROUND((
      CASE
        WHEN w.is_forecast AND COALESCE(p.total_cash_usd, 0) = 0
          THEN COALESCE(pr.forecast_new_money_usd, 0)
        ELSE COALESCE(p.total_cash_usd, 0)
      END / w.goal_usd) * 100, 1)
    ELSE 0
  END AS pct_vs_week_goal,
  COALESCE(b.billed_usd, 0)::numeric(12,2) AS billed_usd,
  COALESCE(b.sales_count, 0) AS sales_count
FROM public.reporting_weeks w
LEFT JOIN pay p ON p.month_key = w.month_key AND p.week_code = w.week_code
LEFT JOIN billed b ON b.month_key = w.month_key AND b.week_code = w.week_code
LEFT JOIN proj pr ON pr.month_key = w.month_key AND pr.week_code = w.week_code;

-- 16.5 Subpestaña 7 (Balance 100k + Resumen integrado): Consolidado mensual global
CREATE OR REPLACE VIEW public.v_balance_100k_summary
WITH (security_invoker = true) AS
WITH pay AS (
  SELECT
    month_key,
    COALESCE(SUM(amount_usd) FILTER (WHERE is_delayed_cash = false), 0)::numeric(12,2) AS cash_new_usd,
    COALESCE(SUM(amount_usd) FILTER (WHERE is_delayed_cash = true), 0)::numeric(12,2) AS cash_delayed_usd,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS total_cash_usd,
    COALESCE(SUM(amount_eur) FILTER (WHERE is_delayed_cash = true), 0)::numeric(12,2) AS cash_delayed_eur,
    COUNT(*) FILTER (WHERE is_delayed_cash = true) AS delayed_payments_count,
    COUNT(DISTINCT client_name) FILTER (WHERE is_delayed_cash = true) AS delayed_clients_count
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
  GROUP BY month_key
),
ads AS (
  SELECT
    month_key,
    COALESCE(SUM(spend), 0)::numeric(12,2) AS total_ad_spend_eur,
    COALESCE(SUM(nexus_opportunities_count), 0) AS total_nexus_opps
  FROM public.meta_ads_weekly_metrics
  GROUP BY month_key
),
acq_cash AS (
  SELECT
    month_key,
    COALESCE(SUM(cash_new_eur) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS acquisition_cash_new_eur
  FROM public.funnel_operations
  WHERE funnel IN ('vsl', 'social', 'webinar')
  GROUP BY month_key
),
saldos AS (
  SELECT
    month_key,
    COALESCE(SUM(pending_eur), 0)::numeric(12,2) AS pending_balances_eur,
    COALESCE(SUM(pending_usd), 0)::numeric(12,2) AS pending_balances_usd
  FROM public.pending_balances
  WHERE status IN ('pendiente', 'parcial')
  GROUP BY month_key
),
proj AS (
  SELECT
    month_key,
    COALESCE(SUM(projected_usd) FILTER (WHERE category IN ('llamadas_agendadas', 'webinar_leads')), 0)::numeric(12,2) AS next_week_new_money_usd,
    COALESCE(SUM(projected_usd) FILTER (WHERE category = 'seguimiento_nexus'), 0)::numeric(12,2) AS seguimiento_potential_usd,
    COALESCE(SUM(projected_usd) FILTER (WHERE category = 'renovaciones_caducadas'), 0)::numeric(12,2) AS renewals_potential_usd
  FROM public.balance_100k_projections
  GROUP BY month_key
)
SELECT
  rm.month_key,
  rm.label,
  rm.cutoff_label,
  rm.goal_usd,
  rm.weekly_goal_usd,
  rm.days_remaining,
  COALESCE(p.cash_new_usd, 0)::numeric(12,2) AS cash_new_usd,
  COALESCE(p.cash_delayed_usd, 0)::numeric(12,2) AS cash_delayed_usd,
  COALESCE(p.total_cash_usd, 0)::numeric(12,2) AS total_cash_usd,
  GREATEST(rm.goal_usd - COALESCE(p.total_cash_usd, 0), 0)::numeric(12,2) AS remaining_to_goal_usd,
  ROUND((COALESCE(p.total_cash_usd, 0) / rm.goal_usd) * 100, 1) AS pct_goal,
  COALESCE(p.cash_delayed_eur, 0)::numeric(12,2) AS cash_delayed_eur,
  COALESCE(p.delayed_payments_count, 0) AS delayed_payments_count,
  COALESCE(p.delayed_clients_count, 0) AS delayed_clients_count,
  COALESCE(a.total_ad_spend_eur, 0)::numeric(12,2) AS total_ad_spend_eur,
  COALESCE(ac.acquisition_cash_new_eur, 0)::numeric(12,2) AS acquisition_cash_new_eur,
  CASE
    WHEN COALESCE(a.total_ad_spend_eur, 0) > 0
      THEN ROUND(COALESCE(ac.acquisition_cash_new_eur, 0) / a.total_ad_spend_eur, 2)
    ELSE NULL
  END AS global_roas,
  COALESCE(s.pending_balances_eur, 0)::numeric(12,2) AS pending_balances_eur,
  COALESCE(s.pending_balances_usd, 0)::numeric(12,2) AS pending_balances_usd,
  COALESCE(pr.next_week_new_money_usd, 0)::numeric(12,2) AS next_week_new_money_usd,
  COALESCE(pr.seguimiento_potential_usd, 0)::numeric(12,2) AS seguimiento_potential_usd,
  COALESCE(pr.renewals_potential_usd, 0)::numeric(12,2) AS renewals_potential_usd,
  rm.verification_summary,
  rm.limitation_summary
FROM public.reporting_months rm
LEFT JOIN pay p ON p.month_key = rm.month_key
LEFT JOIN ads a ON a.month_key = rm.month_key
LEFT JOIN acq_cash ac ON ac.month_key = rm.month_key
LEFT JOIN saldos s ON s.month_key = rm.month_key
LEFT JOIN proj pr ON pr.month_key = rm.month_key;

-- 16.6 Mix mensual por embudo en USD (integrado en Subpestaña 7: Balance 100k)
CREATE OR REPLACE VIEW public.v_funnel_mix_monthly
WITH (security_invoker = true) AS
WITH totals AS (
  SELECT
    month_key,
    funnel,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS total_usd,
    COALESCE(SUM(amount_usd) FILTER (WHERE is_delayed_cash = false), 0)::numeric(12,2) AS new_cash_usd,
    COALESCE(SUM(amount_usd) FILTER (WHERE is_delayed_cash = true), 0)::numeric(12,2) AS delayed_cash_usd
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
  GROUP BY month_key, funnel
),
month_sum AS (
  SELECT month_key, NULLIF(SUM(total_usd), 0) AS grand_total_usd
  FROM totals
  GROUP BY month_key
)
SELECT
  t.month_key,
  t.funnel,
  t.total_usd,
  t.new_cash_usd,
  t.delayed_cash_usd,
  COALESCE(ROUND((t.total_usd / ms.grand_total_usd) * 100, 1), 0)::numeric(5,1) AS pct_share
FROM totals t
JOIN month_sum ms ON ms.month_key = t.month_key;

-- -----------------------------------------------------------------------------
-- 17. Grants explícitos para API de datos (PostgREST: solo authenticated, nunca anon)
-- -----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT INSERT, UPDATE, DELETE ON
  public.dashboard_users,
  public.data_sources,
  public.closers,
  public.ingestion_runs,
  public.reporting_months,
  public.reporting_weeks,
  public.verified_payments,
  public.cerrado_reconciliations,
  public.meta_ads_weekly_metrics,
  public.funnel_operations,
  public.backend_renewals_watch,
  public.pending_balances,
  public.balance_100k_projections,
  public.period_notes
TO authenticated;

-- -----------------------------------------------------------------------------
-- 18. Seeds idempotentes: Catálogo exacto de fuentes EVO y Closers de Nexus
-- -----------------------------------------------------------------------------
INSERT INTO public.data_sources (code, name, category, external_identifier, connection_status, config, status_note)
VALUES
  (
    'excel_cuentas',
    'Excel mensual CUENTAS (Google Drive)',
    'excel',
    '1QiIdSNkwgnKajKRLXOxx5pgYoXhCVUvc9Qgb6fj1Yj4',
    'connected',
    '{"drive_file_id":"1QiIdSNkwgnKajKRLXOxx5pgYoXhCVUvc9Qgb6fj1Yj4","role":"punto_de_partida_mensual"}'::jsonb,
    'Pestaña del mes en curso (ej. DIC). Marca qué ventas atribuye Alex al mes.'
  ),
  (
    'nexus_crm',
    'Nexus (HighLevel) · Pipelines y Facturado',
    'crm',
    'Bkb2lRyzP6o8wMaJvUCl',
    'connected',
    '{
      "location_id":"Bkb2lRyzP6o8wMaJvUCl",
      "cash_collected_custom_field":"qzH6SsjKRRdJkLN4CHea",
      "pipelines":{
        "social_funnel":"kPu6rr0jIN1okL1Fqrmv",
        "lanzamientos":"4By0d8uuSsaemkbCFOsk",
        "vsl":"RlfSDupwxDH65RSNnpdc",
        "producto":"8L2BC0msOg6L71jMOEWs"
      },
      "producto_venta_stage_id":"0c6a7773-5583-4e7d-bce0-844f0b1410d0"
    }'::jsonb,
    'Fuente de oportunidades, cierres, embudo, closer y Facturado en USD.'
  ),
  (
    'meta_ads_nexus',
    'Meta Ads vía Nexus (HighLevel Reporting)',
    'ads',
    'act_714887977831115',
    'connected',
    '{
      "ad_account_id":"act_714887977831115",
      "endpoints":["fb-get-reporting-list","fb-get-reporting"],
      "type":"INTEGRATION",
      "prefixes":{
        "vsl":["VSLF_EVO_ESP_"],
        "social":["SF_EVO_ESP_"],
        "webinar":["WF_EVO_ESP_","WEBINAR_","WEBINAR_EVERGREEN_"]
      }
    }'::jsonb,
    'Consulta semanal por prefijo de campaña. No devuelve divisa explícita ni leads de Meta (se usa CPO sobre oportunidades Nexus).'
  ),
  (
    'stripe',
    'Stripe (Pagos confirmados)',
    'payments',
    'aglorente8@gmail.com',
    'disconnected',
    '{"account_email":"aglorente8@gmail.com","exclude_payouts_to_wio":true}'::jsonb,
    'Pendiente de reconectar sesión/conector para verificar cargos en tiempo real.'
  ),
  (
    'hotmart',
    'Hotmart + Respaldo Gmail alex@alexgarlo.com',
    'payments',
    'alex@alexgarlo.com',
    'manual_email',
    '{"backup_gmail":"alex@alexgarlo.com","subject_query":"Venta realizada","exclude_payouts_to_wio":true}'::jsonb,
    'Conector Hotmart pendiente de iniciar sesión; respaldo activo vía correos «Venta realizada».'
  ),
  (
    'wio_business',
    'Wio Business (Transferencias directas EUR/USD)',
    'payments',
    'aglorente8@gmail.com',
    'manual_email',
    '{"gmail_account":"aglorente8@gmail.com","exclude_internal_payouts":true}'::jsonb,
    'Sin conector bancario directo; se lee vía avisos de ingreso en Gmail personal (sin abrir correos que requieran acción personal de Alex).'
  ),
  (
    'sequra',
    'seQura (Pagos financiados confirmados)',
    'payments',
    'sequra',
    'connected',
    '{}'::jsonb,
    'Pagos confirmados cuando aplica.'
  ),
  (
    'whatsapp',
    'WhatsApp (Triangulación de cierres, reservas y bajas)',
    'triangulation',
    'whatsapp',
    'connected',
    '{}'::jsonb,
    'Detecta cierres recientes, reservas, renovaciones, bajas o acuerdos aún no volcados en Nexus/Excel.'
  ),
  (
    'fathom',
    'Fathom (Grabaciones y resúmenes de llamadas)',
    'triangulation',
    'fathom',
    'connected',
    '{}'::jsonb,
    'Verifica closer, importe pactado, reserva/onboarding o No Compra.'
  ),
  (
    'google_calendar',
    'Google Calendar (Agenda comercial S+1)',
    'triangulation',
    'calendar_ventas',
    'connected',
    '{"default_close_rate":0.30}'::jsonb,
    'Alimenta la previsión de dinero nuevo semanal en Balance 100k.'
  )
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  external_identifier = EXCLUDED.external_identifier,
  config = EXCLUDED.config,
  status_note = EXCLUDED.status_note,
  updated_at = now();

INSERT INTO public.closers (code, display_name, full_name, nexus_user_id)
VALUES
  ('alex',   'Alex',   'Alex Garlo',       'cd13mvwjW6HtDWnZCjXx'),
  ('ruben',  'Rubén',  'Rubén Chumillas',  'W23kBLDk865CpjDJqoVg'),
  ('andrea', 'Andrea', 'Andrea',           'ZhVXfKSr8teGRaMzy0C8'),
  ('neus',   'Neus',   'Neus Caceres',     'fmMYFuy4FK4zWnPlAtwF'),
  ('equipo', 'Equipo', 'Equipo / Escala',  NULL)
ON CONFLICT (code) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  full_name = EXCLUDED.full_name,
  nexus_user_id = EXCLUDED.nexus_user_id,
  updated_at = now();

COMMIT;
