-- =============================================================================
-- 0004_calls_cac_and_date_range.sql
-- Llamadas, CAC y RPCs de rango libre [p_start, p_end].
-- YA APLICADA en el proyecto live lwjrvgvdtbvnvlgbknpu. No reejecutar en producción.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.sales_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nexus_opportunity_id text,
  nexus_calendar_event_id text,
  nexus_contact_id text,
  contact_name text NOT NULL,
  funnel public.funnel_type NOT NULL,
  closer_code text REFERENCES public.closers(code),
  call_date date NOT NULL,
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  week_code public.week_code NOT NULL,
  pipeline_stage text,
  appointment_status text,
  call_status text NOT NULL,
  is_counted_call boolean NOT NULL DEFAULT true,
  source_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sales_calls_funnel_opp
  ON public.sales_calls (funnel, nexus_opportunity_id)
  WHERE nexus_opportunity_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_sales_calls_funnel_cal_no_opp
  ON public.sales_calls (funnel, nexus_calendar_event_id)
  WHERE nexus_opportunity_id IS NULL AND nexus_calendar_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sales_calls_funnel_date
  ON public.sales_calls (funnel, call_date)
  WHERE is_counted_call = true;
CREATE INDEX IF NOT EXISTS idx_sales_calls_month_week
  ON public.sales_calls (month_key, week_code, funnel)
  WHERE is_counted_call = true;
CREATE INDEX IF NOT EXISTS idx_sales_calls_closer
  ON public.sales_calls (closer_code)
  WHERE closer_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.ad_spend_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spend_date date NOT NULL,
  month_key text NOT NULL REFERENCES public.reporting_months(month_key) ON DELETE CASCADE,
  week_code public.week_code NOT NULL,
  funnel public.funnel_type NOT NULL,
  spend_eur numeric(12,2) NOT NULL DEFAULT 0,
  clicks integer NOT NULL DEFAULT 0,
  impressions integer NOT NULL DEFAULT 0,
  ad_account_id text NOT NULL DEFAULT 'act_714887977831115',
  source text NOT NULL DEFAULT 'meta_ads_daily_nexus',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ad_spend_daily_date_funnel
  ON public.ad_spend_daily (spend_date, funnel);
CREATE INDEX IF NOT EXISTS idx_ad_spend_daily_funnel_date
  ON public.ad_spend_daily (funnel, spend_date);
CREATE INDEX IF NOT EXISTS idx_ad_spend_daily_month_week
  ON public.ad_spend_daily (month_key, week_code, funnel);

ALTER TABLE public.sales_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_spend_daily ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sales_calls_read_ceo_dir ON public.sales_calls;
CREATE POLICY sales_calls_read_ceo_dir ON public.sales_calls
  FOR SELECT TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]));
DROP POLICY IF EXISTS sales_calls_insert_ceo ON public.sales_calls;
CREATE POLICY sales_calls_insert_ceo ON public.sales_calls
  FOR INSERT TO authenticated
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role]));
DROP POLICY IF EXISTS sales_calls_update_ceo ON public.sales_calls;
CREATE POLICY sales_calls_update_ceo ON public.sales_calls
  FOR UPDATE TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role]))
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role]));
DROP POLICY IF EXISTS sales_calls_delete_ceo ON public.sales_calls;
CREATE POLICY sales_calls_delete_ceo ON public.sales_calls
  FOR DELETE TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role]));

DROP POLICY IF EXISTS ad_spend_daily_read_ceo_dir ON public.ad_spend_daily;
CREATE POLICY ad_spend_daily_read_ceo_dir ON public.ad_spend_daily
  FOR SELECT TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role, 'direccion'::public.dashboard_role]));
DROP POLICY IF EXISTS ad_spend_daily_insert_ceo ON public.ad_spend_daily;
CREATE POLICY ad_spend_daily_insert_ceo ON public.ad_spend_daily
  FOR INSERT TO authenticated
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role]));
DROP POLICY IF EXISTS ad_spend_daily_update_ceo ON public.ad_spend_daily;
CREATE POLICY ad_spend_daily_update_ceo ON public.ad_spend_daily
  FOR UPDATE TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role]))
  WITH CHECK (internal.has_role(ARRAY['ceo'::public.dashboard_role]));
DROP POLICY IF EXISTS ad_spend_daily_delete_ceo ON public.ad_spend_daily;
CREATE POLICY ad_spend_daily_delete_ceo ON public.ad_spend_daily
  FOR DELETE TO authenticated
  USING (internal.has_role(ARRAY['ceo'::public.dashboard_role]));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_calls TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ad_spend_daily TO authenticated;

-- Las vistas v_cerrado_cohort_* y v_funnel_cohort_* incorporan:
-- dinero_invertido_eur, llamadas_count, coste_por_llamada_eur,
-- coste_por_llamada_relativo_pct, cierres_count, cac_eur, cac_relativo_pct
-- y, en Cerrado, roas_facturado y cash_collected_roas.
-- El frontend de rango libre consume las RPCs siguientes, no esas vistas mensuales.

CREATE OR REPLACE FUNCTION public.get_cerrado_cohort_range(p_start date, p_end date)
RETURNS TABLE(
  range_start date,
  range_end date,
  sales_rows bigint,
  cierres_count bigint,
  dinero_invertido_eur numeric,
  facturado_eur numeric,
  facturado_usd numeric,
  recolectado_de_lo_facturado_eur numeric,
  recolectado_de_lo_facturado_usd numeric,
  recolectado_posterior_al_rango_eur numeric,
  recolectado_posterior_al_rango_usd numeric,
  recibido_de_anteriores_eur numeric,
  recibido_de_anteriores_usd numeric,
  pendiente_de_lo_facturado_eur numeric,
  roas_facturado numeric,
  cash_collected_roas numeric,
  llamadas_count bigint,
  coste_por_llamada_eur numeric,
  coste_por_llamada_relativo_pct numeric,
  cac_eur numeric,
  cac_relativo_pct numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $$
  WITH billed AS (
    SELECT
      COUNT(*) FILTER (WHERE c.moved_to_delayed_cash = false) AS sales_rows,
      COUNT(*) FILTER (WHERE c.moved_to_delayed_cash = false AND c.reconciliation_status <> 'baja' AND c.billed_eur > 0) AS cierres_count,
      COALESCE(SUM(c.billed_eur) FILTER (WHERE c.moved_to_delayed_cash = false), 0)::numeric(12,2) AS facturado_eur,
      COALESCE(SUM(c.billed_usd) FILTER (WHERE c.moved_to_delayed_cash = false), 0)::numeric(12,2) AS facturado_usd
    FROM public.cerrado_reconciliations c
    WHERE (
      (c.sale_date IS NOT NULL AND c.sale_date BETWEEN p_start AND p_end)
      OR (
        c.sale_date IS NULL
        AND p_start <= to_date(c.month_key || '-01', 'YYYY-MM-DD')
        AND p_end >= LEAST(
          (date_trunc('month', to_date(c.month_key || '-01', 'YYYY-MM-DD')) + interval '1 month - 1 day')::date,
          (to_date(c.month_key || '-01', 'YYYY-MM-DD') + interval '19 days')::date
        )
      )
    )
  ),
  cohort_rec AS (
    SELECT
      COALESCE(SUM(vp.amount_eur), 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
      COALESCE(SUM(vp.amount_usd), 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
      COALESCE(SUM(vp.amount_eur) FILTER (WHERE vp.payment_date > p_end), 0)::numeric(12,2) AS recolectado_posterior_al_rango_eur,
      COALESCE(SUM(vp.amount_usd) FILTER (WHERE vp.payment_date > p_end), 0)::numeric(12,2) AS recolectado_posterior_al_rango_usd
    FROM public.verified_payments vp
    WHERE vp.is_internal_payout = false
      AND vp.is_duplicate_refund_pending = false
      AND vp.sale_date IS NOT NULL
      AND vp.sale_date BETWEEN p_start AND p_end
  ),
  from_prev AS (
    SELECT
      COALESCE(SUM(vp.amount_eur), 0)::numeric(12,2) AS recibido_de_anteriores_eur,
      COALESCE(SUM(vp.amount_usd), 0)::numeric(12,2) AS recibido_de_anteriores_usd
    FROM public.verified_payments vp
    WHERE vp.is_internal_payout = false
      AND vp.is_duplicate_refund_pending = false
      AND vp.payment_date BETWEEN p_start AND p_end
      AND (
        vp.sale_date < p_start
        OR (vp.sale_date IS NULL AND vp.sale_month_key < to_char(p_start, 'YYYY-MM'))
      )
  ),
  ads AS (
    SELECT COALESCE(SUM(spend_eur), 0)::numeric(12,2) AS dinero_invertido_eur
    FROM public.ad_spend_daily
    WHERE spend_date BETWEEN p_start AND p_end
  ),
  calls AS (
    SELECT COUNT(*) FILTER (WHERE is_counted_call = true) AS llamadas_count
    FROM public.sales_calls
    WHERE call_date BETWEEN p_start AND p_end
  )
  SELECT
    p_start AS range_start,
    p_end AS range_end,
    b.sales_rows,
    b.cierres_count,
    a.dinero_invertido_eur,
    b.facturado_eur,
    b.facturado_usd,
    cr.recolectado_de_lo_facturado_eur,
    cr.recolectado_de_lo_facturado_usd,
    cr.recolectado_posterior_al_rango_eur,
    cr.recolectado_posterior_al_rango_usd,
    fp.recibido_de_anteriores_eur,
    fp.recibido_de_anteriores_usd,
    GREATEST(b.facturado_eur - cr.recolectado_de_lo_facturado_eur, 0)::numeric(12,2) AS pendiente_de_lo_facturado_eur,
    CASE WHEN a.dinero_invertido_eur > 0 THEN ROUND(b.facturado_eur / a.dinero_invertido_eur, 2) ELSE NULL END AS roas_facturado,
    CASE WHEN a.dinero_invertido_eur > 0 THEN ROUND(cr.recolectado_de_lo_facturado_eur / a.dinero_invertido_eur, 2) ELSE NULL END AS cash_collected_roas,
    cl.llamadas_count,
    CASE WHEN a.dinero_invertido_eur > 0 AND cl.llamadas_count > 0 THEN ROUND(a.dinero_invertido_eur / cl.llamadas_count, 2) ELSE NULL END AS coste_por_llamada_eur,
    CASE WHEN a.dinero_invertido_eur > 0 AND cl.llamadas_count > 0 THEN ROUND(((a.dinero_invertido_eur / cl.llamadas_count) / 4000.0) * 100.0, 2) ELSE NULL END AS coste_por_llamada_relativo_pct,
    CASE WHEN a.dinero_invertido_eur > 0 AND b.cierres_count > 0 THEN ROUND(a.dinero_invertido_eur / b.cierres_count, 2) ELSE NULL END AS cac_eur,
    CASE WHEN a.dinero_invertido_eur > 0 AND b.cierres_count > 0 THEN ROUND(((a.dinero_invertido_eur / b.cierres_count) / 4000.0) * 100.0, 2) ELSE NULL END AS cac_relativo_pct
  FROM billed b
  CROSS JOIN cohort_rec cr
  CROSS JOIN from_prev fp
  CROSS JOIN ads a
  CROSS JOIN calls cl;
$$;

CREATE OR REPLACE FUNCTION public.get_funnel_cohort_range(p_start date, p_end date)
RETURNS TABLE(
  funnel public.funnel_type,
  dinero_invertido_eur numeric,
  facturado_eur numeric,
  facturado_usd numeric,
  recolectado_de_lo_facturado_eur numeric,
  recolectado_de_lo_facturado_usd numeric,
  recolectado_posterior_al_rango_eur numeric,
  recibido_de_anteriores_eur numeric,
  recibido_de_anteriores_usd numeric,
  roas_facturado numeric,
  cash_collected_roas numeric,
  active_sales_count bigint,
  cierres_count bigint,
  llamadas_count bigint,
  coste_por_llamada_eur numeric,
  coste_por_llamada_relativo_pct numeric,
  cac_eur numeric,
  cac_relativo_pct numeric,
  clicks bigint,
  impressions bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $$
  WITH funnels(funnel, sort_ord) AS (
    VALUES
      ('vsl'::public.funnel_type, 1),
      ('social'::public.funnel_type, 2),
      ('webinar'::public.funnel_type, 3),
      ('backend'::public.funnel_type, 4)
  ),
  ads AS (
    SELECT
      funnel,
      COALESCE(SUM(spend_eur), 0)::numeric(12,2) AS dinero_invertido_eur,
      COALESCE(SUM(clicks), 0)::bigint AS clicks,
      COALESCE(SUM(impressions), 0)::bigint AS impressions
    FROM public.ad_spend_daily
    WHERE spend_date BETWEEN p_start AND p_end
    GROUP BY funnel
  ),
  billed AS (
    SELECT
      funnel,
      COUNT(*) FILTER (WHERE stage_status IN ('cerrado','cerrado_parcial','cerrado_reserva','cerrado_comprometido') AND excluded_from_funnel_cash = false) AS active_sales_count,
      COALESCE(SUM(billed_eur) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS facturado_eur,
      COALESCE(SUM(billed_usd) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS facturado_usd
    FROM public.funnel_operations
    WHERE operation_date BETWEEN p_start AND p_end
    GROUP BY funnel
  ),
  cohort_rec AS (
    SELECT
      funnel,
      COALESCE(SUM(amount_eur), 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
      COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
      COALESCE(SUM(amount_eur) FILTER (WHERE payment_date > p_end), 0)::numeric(12,2) AS recolectado_posterior_al_rango_eur
    FROM public.verified_payments
    WHERE is_internal_payout = false
      AND is_duplicate_refund_pending = false
      AND sale_date IS NOT NULL
      AND sale_date BETWEEN p_start AND p_end
    GROUP BY funnel
  ),
  from_prev AS (
    SELECT
      funnel,
      COALESCE(SUM(amount_eur), 0)::numeric(12,2) AS recibido_de_anteriores_eur,
      COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS recibido_de_anteriores_usd
    FROM public.verified_payments
    WHERE is_internal_payout = false
      AND is_duplicate_refund_pending = false
      AND payment_date BETWEEN p_start AND p_end
      AND (
        sale_date < p_start
        OR (sale_date IS NULL AND sale_month_key < to_char(p_start, 'YYYY-MM'))
      )
    GROUP BY funnel
  ),
  calls AS (
    SELECT
      funnel,
      COUNT(*) FILTER (WHERE is_counted_call = true) AS llamadas_count
    FROM public.sales_calls
    WHERE call_date BETWEEN p_start AND p_end
    GROUP BY funnel
  )
  SELECT
    fn.funnel,
    COALESCE(a.dinero_invertido_eur, 0)::numeric(12,2) AS dinero_invertido_eur,
    COALESCE(b.facturado_eur, 0)::numeric(12,2) AS facturado_eur,
    COALESCE(b.facturado_usd, 0)::numeric(12,2) AS facturado_usd,
    COALESCE(cr.recolectado_de_lo_facturado_eur, 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
    COALESCE(cr.recolectado_de_lo_facturado_usd, 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
    COALESCE(cr.recolectado_posterior_al_rango_eur, 0)::numeric(12,2) AS recolectado_posterior_al_rango_eur,
    COALESCE(fp.recibido_de_anteriores_eur, 0)::numeric(12,2) AS recibido_de_anteriores_eur,
    COALESCE(fp.recibido_de_anteriores_usd, 0)::numeric(12,2) AS recibido_de_anteriores_usd,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 THEN ROUND(COALESCE(b.facturado_eur, 0) / a.dinero_invertido_eur, 2) ELSE NULL END AS roas_facturado,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 THEN ROUND(COALESCE(cr.recolectado_de_lo_facturado_eur, 0) / a.dinero_invertido_eur, 2) ELSE NULL END AS cash_collected_roas,
    COALESCE(b.active_sales_count, 0) AS active_sales_count,
    COALESCE(b.active_sales_count, 0) AS cierres_count,
    COALESCE(cl.llamadas_count, 0) AS llamadas_count,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 AND COALESCE(cl.llamadas_count, 0) > 0 THEN ROUND(a.dinero_invertido_eur / cl.llamadas_count, 2) ELSE NULL END AS coste_por_llamada_eur,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 AND COALESCE(cl.llamadas_count, 0) > 0 THEN ROUND(((a.dinero_invertido_eur / cl.llamadas_count) / 4000.0) * 100.0, 2) ELSE NULL END AS coste_por_llamada_relativo_pct,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 AND COALESCE(b.active_sales_count, 0) > 0 THEN ROUND(a.dinero_invertido_eur / b.active_sales_count, 2) ELSE NULL END AS cac_eur,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 AND COALESCE(b.active_sales_count, 0) > 0 THEN ROUND(((a.dinero_invertido_eur / b.active_sales_count) / 4000.0) * 100.0, 2) ELSE NULL END AS cac_relativo_pct,
    COALESCE(a.clicks, 0)::bigint AS clicks,
    COALESCE(a.impressions, 0)::bigint AS impressions
  FROM funnels fn
  LEFT JOIN ads a ON a.funnel = fn.funnel
  LEFT JOIN billed b ON b.funnel = fn.funnel
  LEFT JOIN cohort_rec cr ON cr.funnel = fn.funnel
  LEFT JOIN from_prev fp ON fp.funnel = fn.funnel
  LEFT JOIN calls cl ON cl.funnel = fn.funnel
  ORDER BY fn.sort_ord;
$$;

CREATE OR REPLACE FUNCTION public.get_funnel_calls_weekly(p_start date, p_end date)
RETURNS TABLE(
  week_start date,
  week_end date,
  funnel public.funnel_type,
  llamadas_count bigint,
  dinero_invertido_eur numeric,
  coste_por_llamada_eur numeric,
  coste_por_llamada_relativo_pct numeric,
  cierres_count bigint,
  cac_eur numeric,
  cac_relativo_pct numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $$
  WITH weeks AS (
    SELECT
      gs::date AS week_start,
      (gs::date + 6) AS week_end
    FROM generate_series(
      date_trunc('week', p_start::timestamp)::date,
      date_trunc('week', p_end::timestamp)::date,
      interval '7 days'
    ) gs
  ),
  funnels(funnel, sort_ord) AS (
    VALUES
      ('vsl'::public.funnel_type, 1),
      ('social'::public.funnel_type, 2),
      ('webinar'::public.funnel_type, 3),
      ('backend'::public.funnel_type, 4)
  ),
  calls AS (
    SELECT
      date_trunc('week', call_date::timestamp)::date AS week_start,
      funnel,
      COUNT(*) FILTER (WHERE is_counted_call = true) AS llamadas_count
    FROM public.sales_calls
    WHERE call_date BETWEEN p_start AND p_end
    GROUP BY 1, 2
  ),
  ads AS (
    SELECT
      date_trunc('week', spend_date::timestamp)::date AS week_start,
      funnel,
      COALESCE(SUM(spend_eur), 0)::numeric(12,2) AS dinero_invertido_eur
    FROM public.ad_spend_daily
    WHERE spend_date BETWEEN p_start AND p_end
    GROUP BY 1, 2
  ),
  cierres AS (
    SELECT
      date_trunc('week', operation_date::timestamp)::date AS week_start,
      funnel,
      COUNT(*) FILTER (WHERE stage_status IN ('cerrado','cerrado_parcial','cerrado_reserva','cerrado_comprometido') AND excluded_from_funnel_cash = false) AS cierres_count
    FROM public.funnel_operations
    WHERE operation_date BETWEEN p_start AND p_end
    GROUP BY 1, 2
  )
  SELECT
    w.week_start,
    w.week_end,
    fn.funnel,
    COALESCE(cl.llamadas_count, 0) AS llamadas_count,
    COALESCE(a.dinero_invertido_eur, 0)::numeric(12,2) AS dinero_invertido_eur,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 AND COALESCE(cl.llamadas_count, 0) > 0 THEN ROUND(a.dinero_invertido_eur / cl.llamadas_count, 2) ELSE NULL END AS coste_por_llamada_eur,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 AND COALESCE(cl.llamadas_count, 0) > 0 THEN ROUND(((a.dinero_invertido_eur / cl.llamadas_count) / 4000.0) * 100.0, 2) ELSE NULL END AS coste_por_llamada_relativo_pct,
    COALESCE(ci.cierres_count, 0) AS cierres_count,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 AND COALESCE(ci.cierres_count, 0) > 0 THEN ROUND(a.dinero_invertido_eur / ci.cierres_count, 2) ELSE NULL END AS cac_eur,
    CASE WHEN COALESCE(a.dinero_invertido_eur, 0) > 0 AND COALESCE(ci.cierres_count, 0) > 0 THEN ROUND(((a.dinero_invertido_eur / ci.cierres_count) / 4000.0) * 100.0, 2) ELSE NULL END AS cac_relativo_pct
  FROM weeks w
  CROSS JOIN funnels fn
  LEFT JOIN calls cl ON cl.week_start = w.week_start AND cl.funnel = fn.funnel
  LEFT JOIN ads a ON a.week_start = w.week_start AND a.funnel = fn.funnel
  LEFT JOIN cierres ci ON ci.week_start = w.week_start AND ci.funnel = fn.funnel
  ORDER BY w.week_start, fn.sort_ord;
$$;

REVOKE ALL ON FUNCTION public.get_cerrado_cohort_range(date, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_funnel_cohort_range(date, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_funnel_calls_weekly(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_cerrado_cohort_range(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_funnel_cohort_range(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_funnel_calls_weekly(date, date) TO authenticated;
