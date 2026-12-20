-- =============================================================================
-- Dashboard de Dirección EVO · Migración 0007: Control de entrega
-- =============================================================================
-- Referencia del esquema ya aplicado en el proyecto live lwjrvgvdtbvnvlgbknpu.
-- El frontend no reaplica esta migración. El seed de 107 alumnas vive solo en
-- el proyecto live y no se versiona aquí.
--
-- Vistas de lectura (security_invoker = true):
--   v_delivery_global_summary, v_delivery_mentor_summary,
--   v_delivery_clients, v_delivery_alerts
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.delivery_mentors (
  code text PRIMARY KEY,
  display_name text NOT NULL,
  slack_user_id text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.delivery_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL,
  mentor_code text NOT NULL REFERENCES public.delivery_mentors(code) ON DELETE RESTRICT,
  program text NOT NULL DEFAULT 'Acelera',
  slack_channel_id text UNIQUE,
  slack_channel_name text,
  slack_channel_url text,
  drive_sheet_id text,
  drive_sheet_url text,
  has_launched boolean NOT NULL DEFAULT false,
  delivery_status text NOT NULL CHECK (delivery_status = ANY (ARRAY['sin_lanzar', 'vendiendo', 'estancado', 'inactivo'])),
  last_activity_at timestamptz,
  sales_reported_count integer NOT NULL DEFAULT 0 CHECK (sales_reported_count >= 0),
  sales_sources text[] NOT NULL DEFAULT '{}'::text[],
  status_summary text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT delivery_clients_name_mentor_uq UNIQUE (client_name, mentor_code),
  CONSTRAINT delivery_clients_launch_status_chk CHECK (
    ((has_launched = false) AND (delivery_status = 'sin_lanzar'))
    OR ((has_launched = true) AND (delivery_status = ANY (ARRAY['vendiendo', 'estancado', 'inactivo'])))
  )
);

CREATE TABLE IF NOT EXISTS public.delivery_metric_benchmarks (
  metric_key text PRIMARY KEY,
  metric_label text NOT NULL,
  unit text NOT NULL,
  direction text NOT NULL CHECK (direction = ANY (ARRAY['higher_is_better', 'lower_is_better'])),
  red_limit numeric,
  yellow_limit numeric,
  green_limit numeric,
  blue_limit numeric,
  sort_order integer NOT NULL DEFAULT 0,
  notes text
);

CREATE TABLE IF NOT EXISTS public.delivery_client_weekly_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.delivery_clients(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  week_label text NOT NULL,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  statuses jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT delivery_client_weekly_metrics_uq UNIQUE (client_id, week_start)
);

CREATE TABLE IF NOT EXISTS public.delivery_client_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.delivery_clients(id) ON DELETE CASCADE,
  mentor_code text NOT NULL REFERENCES public.delivery_mentors(code) ON DELETE RESTRICT,
  decision_date date NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  slack_permalink text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.delivery_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.delivery_clients(id) ON DELETE CASCADE,
  mentor_code text NOT NULL REFERENCES public.delivery_mentors(code) ON DELETE RESTRICT,
  severity text NOT NULL CHECK (severity = ANY (ARRAY['critica', 'alta', 'media'])),
  title text NOT NULL,
  description text NOT NULL,
  slack_permalink text,
  detected_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'abierta' CHECK (status = ANY (ARRAY['abierta', 'en_curso', 'resuelta'])),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.delivery_audit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.delivery_clients(id) ON DELETE CASCADE,
  requested_by text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  target_bot text NOT NULL DEFAULT 'ENTREGO',
  prompt_payload text NOT NULL,
  status text NOT NULL DEFAULT 'pendiente' CHECK (status = ANY (ARRAY['pendiente', 'enviada', 'completada']))
);

CREATE INDEX IF NOT EXISTS idx_delivery_clients_mentor_status ON public.delivery_clients (mentor_code, delivery_status);
CREATE INDEX IF NOT EXISTS idx_delivery_clients_name ON public.delivery_clients (client_name);
CREATE INDEX IF NOT EXISTS idx_delivery_clients_status ON public.delivery_clients (delivery_status, has_launched);
CREATE INDEX IF NOT EXISTS idx_delivery_weekly_client_week ON public.delivery_client_weekly_metrics (client_id, week_start DESC);
CREATE INDEX IF NOT EXISTS idx_delivery_decisions_client_date ON public.delivery_client_decisions (client_id, decision_date DESC);
CREATE INDEX IF NOT EXISTS idx_delivery_decisions_mentor ON public.delivery_client_decisions (mentor_code);
CREATE INDEX IF NOT EXISTS idx_delivery_alerts_client ON public.delivery_alerts (client_id);
CREATE INDEX IF NOT EXISTS idx_delivery_alerts_mentor ON public.delivery_alerts (mentor_code);
CREATE INDEX IF NOT EXISTS idx_delivery_alerts_status_severity ON public.delivery_alerts (status, severity, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_delivery_audit_requests_client ON public.delivery_audit_requests (client_id, requested_at DESC);

ALTER TABLE public.delivery_mentors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_metric_benchmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_client_weekly_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_client_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_audit_requests ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE VIEW public.v_delivery_global_summary
WITH (security_invoker = true) AS
WITH c AS (
  SELECT
    count(*)::integer AS total_active_clients,
    count(*) FILTER (WHERE NOT has_launched)::integer AS sin_lanzar_count,
    count(*) FILTER (WHERE has_launched)::integer AS en_mercado_count,
    count(*) FILTER (WHERE has_launched AND delivery_status = 'vendiendo')::integer AS vendiendo_count,
    count(*) FILTER (WHERE has_launched AND delivery_status = 'estancado')::integer AS estancado_count,
    count(*) FILTER (WHERE has_launched AND delivery_status = 'inactivo')::integer AS inactivo_count,
    count(*) FILTER (WHERE program = 'Escala')::integer AS escala_count,
    count(*) FILTER (WHERE drive_sheet_id IS NOT NULL)::integer AS clients_with_sheet_count,
    COALESCE(sum(sales_reported_count), 0)::integer AS total_sales_reported,
    max(synced_at) AS last_synced_at
  FROM public.delivery_clients
), a AS (
  SELECT
    count(*) FILTER (WHERE status = ANY (ARRAY['abierta', 'en_curso']))::integer AS open_alerts_count,
    count(*) FILTER (WHERE status = ANY (ARRAY['abierta', 'en_curso']) AND severity = 'critica')::integer AS critical_alerts_count,
    count(*) FILTER (WHERE status = ANY (ARRAY['abierta', 'en_curso']) AND severity = 'alta')::integer AS high_alerts_count,
    count(*) FILTER (WHERE status = ANY (ARRAY['abierta', 'en_curso']) AND severity = 'media')::integer AS medium_alerts_count
  FROM public.delivery_alerts
)
SELECT
  c.total_active_clients,
  c.sin_lanzar_count,
  round(CASE WHEN c.total_active_clients > 0 THEN c.sin_lanzar_count::numeric / c.total_active_clients::numeric * 100 ELSE 0 END, 1) AS sin_lanzar_pct_total,
  c.en_mercado_count,
  round(CASE WHEN c.total_active_clients > 0 THEN c.en_mercado_count::numeric / c.total_active_clients::numeric * 100 ELSE 0 END, 1) AS en_mercado_pct_total,
  c.vendiendo_count,
  round(CASE WHEN c.en_mercado_count > 0 THEN c.vendiendo_count::numeric / c.en_mercado_count::numeric * 100 ELSE 0 END, 1) AS vendiendo_pct_mercado,
  c.estancado_count,
  round(CASE WHEN c.en_mercado_count > 0 THEN c.estancado_count::numeric / c.en_mercado_count::numeric * 100 ELSE 0 END, 1) AS estancado_pct_mercado,
  c.inactivo_count,
  round(CASE WHEN c.en_mercado_count > 0 THEN c.inactivo_count::numeric / c.en_mercado_count::numeric * 100 ELSE 0 END, 1) AS inactivo_pct_mercado,
  c.escala_count,
  c.clients_with_sheet_count,
  c.total_sales_reported,
  a.open_alerts_count,
  a.critical_alerts_count,
  a.high_alerts_count,
  a.medium_alerts_count,
  c.last_synced_at
FROM c, a;

CREATE OR REPLACE VIEW public.v_delivery_mentor_summary
WITH (security_invoker = true) AS
SELECT
  m.code AS mentor_code,
  m.display_name AS mentor_name,
  m.slack_user_id,
  m.is_active,
  m.sort_order,
  count(c.id)::integer AS total_active_clients,
  count(c.id) FILTER (WHERE NOT c.has_launched)::integer AS sin_lanzar_count,
  count(c.id) FILTER (WHERE c.has_launched)::integer AS en_mercado_count,
  count(c.id) FILTER (WHERE c.has_launched AND c.delivery_status = 'vendiendo')::integer AS vendiendo_count,
  round(CASE WHEN count(c.id) FILTER (WHERE c.has_launched) > 0 THEN count(c.id) FILTER (WHERE c.has_launched AND c.delivery_status = 'vendiendo')::numeric / count(c.id) FILTER (WHERE c.has_launched)::numeric * 100 ELSE 0 END, 1) AS vendiendo_pct_mercado,
  count(c.id) FILTER (WHERE c.has_launched AND c.delivery_status = 'estancado')::integer AS estancado_count,
  round(CASE WHEN count(c.id) FILTER (WHERE c.has_launched) > 0 THEN count(c.id) FILTER (WHERE c.has_launched AND c.delivery_status = 'estancado')::numeric / count(c.id) FILTER (WHERE c.has_launched)::numeric * 100 ELSE 0 END, 1) AS estancado_pct_mercado,
  count(c.id) FILTER (WHERE c.has_launched AND c.delivery_status = 'inactivo')::integer AS inactivo_count,
  round(CASE WHEN count(c.id) FILTER (WHERE c.has_launched) > 0 THEN count(c.id) FILTER (WHERE c.has_launched AND c.delivery_status = 'inactivo')::numeric / count(c.id) FILTER (WHERE c.has_launched)::numeric * 100 ELSE 0 END, 1) AS inactivo_pct_mercado,
  COALESCE(sum(c.sales_reported_count), 0)::integer AS total_sales_reported,
  COALESCE(al.open_alerts_count, 0) AS open_alerts_count,
  COALESCE(al.critical_alerts_count, 0) AS critical_alerts_count
FROM public.delivery_mentors m
LEFT JOIN public.delivery_clients c ON c.mentor_code = m.code
LEFT JOIN (
  SELECT
    mentor_code,
    count(*) FILTER (WHERE status = ANY (ARRAY['abierta', 'en_curso']))::integer AS open_alerts_count,
    count(*) FILTER (WHERE status = ANY (ARRAY['abierta', 'en_curso']) AND severity = 'critica')::integer AS critical_alerts_count
  FROM public.delivery_alerts
  GROUP BY mentor_code
) al ON al.mentor_code = m.code
GROUP BY m.code, m.display_name, m.slack_user_id, m.is_active, m.sort_order, al.open_alerts_count, al.critical_alerts_count
ORDER BY m.sort_order, m.display_name;

CREATE OR REPLACE VIEW public.v_delivery_clients
WITH (security_invoker = true) AS
SELECT
  c.id,
  c.client_name,
  c.mentor_code,
  m.display_name AS mentor_name,
  c.program,
  c.slack_channel_id,
  c.slack_channel_name,
  c.slack_channel_url,
  c.drive_sheet_id,
  c.drive_sheet_url,
  c.has_launched,
  c.delivery_status,
  c.last_activity_at,
  c.sales_reported_count,
  c.sales_sources,
  c.status_summary,
  COALESCE(wm.weeks_with_metrics_count, 0) AS weeks_with_metrics_count,
  wm.latest_week_start,
  COALESCE(al.open_alerts_count, 0) AS open_alerts_count,
  COALESCE(al.critical_alerts_count, 0) AS critical_alerts_count,
  ld.decision_date AS last_decision_date,
  ld.title AS last_decision_title,
  ld.summary AS last_decision_summary,
  c.synced_at,
  c.created_at,
  c.updated_at
FROM public.delivery_clients c
JOIN public.delivery_mentors m ON m.code = c.mentor_code
LEFT JOIN (
  SELECT client_id, count(*)::integer AS weeks_with_metrics_count, max(week_start) AS latest_week_start
  FROM public.delivery_client_weekly_metrics
  GROUP BY client_id
) wm ON wm.client_id = c.id
LEFT JOIN (
  SELECT
    client_id,
    count(*) FILTER (WHERE status = ANY (ARRAY['abierta', 'en_curso']))::integer AS open_alerts_count,
    count(*) FILTER (WHERE status = ANY (ARRAY['abierta', 'en_curso']) AND severity = 'critica')::integer AS critical_alerts_count
  FROM public.delivery_alerts
  GROUP BY client_id
) al ON al.client_id = c.id
LEFT JOIN LATERAL (
  SELECT d.decision_date, d.title, d.summary
  FROM public.delivery_client_decisions d
  WHERE d.client_id = c.id
  ORDER BY d.decision_date DESC, d.created_at DESC
  LIMIT 1
) ld ON true
ORDER BY m.sort_order,
  CASE c.delivery_status
    WHEN 'vendiendo' THEN 1
    WHEN 'estancado' THEN 2
    WHEN 'inactivo' THEN 3
    WHEN 'sin_lanzar' THEN 4
  END,
  c.client_name;

CREATE OR REPLACE VIEW public.v_delivery_alerts
WITH (security_invoker = true) AS
SELECT
  a.id,
  a.client_id,
  c.client_name,
  c.program,
  c.delivery_status,
  a.mentor_code,
  m.display_name AS mentor_name,
  a.severity,
  a.title,
  a.description,
  a.slack_permalink,
  a.detected_at,
  a.status,
  a.created_at,
  a.updated_at
FROM public.delivery_alerts a
JOIN public.delivery_clients c ON c.id = a.client_id
JOIN public.delivery_mentors m ON m.code = a.mentor_code
ORDER BY
  CASE a.status WHEN 'abierta' THEN 1 WHEN 'en_curso' THEN 2 ELSE 3 END,
  CASE a.severity WHEN 'critica' THEN 1 WHEN 'alta' THEN 2 ELSE 3 END,
  a.detected_at DESC;

COMMIT;
