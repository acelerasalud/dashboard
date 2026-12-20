-- =============================================================================
-- Dashboard de Dirección EVO · Migración 0003: Contabilidad por Cohortes y KPIs
-- =============================================================================
-- Norma fija aprobada para Control de caja y ventas:
--   1. Vínculo explícito pago <-> venta (cerrado_reconciliation_id) + cohorte
--      por fecha de facturación (sale_date, sale_month_key, sale_week_code)
--      separada de la fecha real de cobro (payment_date, month_key, week_code).
--   2. Cuando un cliente paga más tarde una venta facturada previamente:
--      - En el periodo de facturación (sale_date): suma a recolectado_de_lo_facturado
--        y reduce el saldo pendiente de esa venta.
--      - En el periodo de cobro (payment_date, si sale_date < inicio del periodo):
--        suma a recibido_de_anteriores (y NO a recolectado_de_lo_facturado).
--   3. Nuevo orden de KPIs:
--      - Vista general (Cerrado): facturado, recolectado_de_lo_facturado, recibido_de_anteriores.
--      - Por embudo (VSL, Social, Webinar, Back-end): dinero_invertido, facturado,
--        recolectado_de_lo_facturado, recibido_de_anteriores, roas_facturado,
--        cash_collected_roas (nunca mezcla recibido_de_anteriores).
-- =============================================================================
-- Ya aplicada en el proyecto live lwjrvgvdtbvnvlgbknpu. Se versiona aquí para
-- mantener el historial del repositorio alineado con producción.

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Nuevas columnas de cohorte y vínculo venta <-> pago en verified_payments
-- -----------------------------------------------------------------------------
ALTER TABLE public.verified_payments
  ADD COLUMN IF NOT EXISTS cerrado_reconciliation_id uuid REFERENCES public.cerrado_reconciliations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sale_date date,
  ADD COLUMN IF NOT EXISTS sale_month_key text,
  ADD COLUMN IF NOT EXISTS sale_week_code public.week_code;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'verified_payments_sale_month_key_check'
      AND conrelid = 'public.verified_payments'::regclass
  ) THEN
    ALTER TABLE public.verified_payments
      ADD CONSTRAINT verified_payments_sale_month_key_check
      CHECK (sale_month_key IS NULL OR sale_month_key ~ '^[0-9]{4}-[0-9]{2}$');
  END IF;
END $$;

-- Índices de rendimiento para consultas de cohortes (mensual y semanal)
CREATE INDEX IF NOT EXISTS idx_verified_payments_cerrado_id
  ON public.verified_payments (cerrado_reconciliation_id)
  WHERE cerrado_reconciliation_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_verified_payments_sale_cohort
  ON public.verified_payments (sale_month_key, sale_week_code, funnel)
  WHERE is_internal_payout = false AND is_duplicate_refund_pending = false;

CREATE INDEX IF NOT EXISTS idx_verified_payments_pay_cohort
  ON public.verified_payments (month_key, week_code, funnel, sale_date)
  WHERE is_internal_payout = false AND is_duplicate_refund_pending = false;

-- -----------------------------------------------------------------------------
-- 2. Backfill idempotente de vínculo venta <-> pago para Noviembre y Diciembre 2026
-- -----------------------------------------------------------------------------
-- 2.1 Vincular cada pago válido con su venta real en cerrado_reconciliations
--     (excluyendo filas moved_to_delayed_cash = true para enlazar siempre con el mes real de venta)
UPDATE public.verified_payments vp
SET cerrado_reconciliation_id = matched.cerrado_id
FROM (
  SELECT DISTINCT ON (p.id)
    p.id AS payment_id,
    c.id AS cerrado_id
  FROM public.verified_payments p
  JOIN public.cerrado_reconciliations c
    ON c.moved_to_delayed_cash = false
   AND c.month_key = COALESCE(p.original_close_month, p.month_key)
   AND (
     (p.nexus_opportunity_id IS NOT NULL AND c.nexus_opportunity_id = p.nexus_opportunity_id)
     OR lower(trim(p.client_name)) = lower(trim(c.client_name))
   )
  WHERE p.is_internal_payout = false
    AND p.is_duplicate_refund_pending = false
  ORDER BY p.id,
    (p.nexus_opportunity_id IS NOT NULL AND c.nexus_opportunity_id = p.nexus_opportunity_id) DESC,
    c.created_at ASC
) matched
WHERE vp.id = matched.payment_id;

-- 2.2 Poblar sale_month_key, sale_week_code y sale_date desde la venta vinculada
UPDATE public.verified_payments vp
SET
  sale_month_key = c.month_key,
  sale_week_code = c.week_code,
  sale_date = COALESCE(c.sale_date, vp.original_close_date, vp.payment_date)
FROM public.cerrado_reconciliations c
WHERE vp.cerrado_reconciliation_id = c.id
  AND vp.is_internal_payout = false
  AND vp.is_duplicate_refund_pending = false;

-- 2.3 Pagos válidos sin fila en cerrado_reconciliations (ventas de meses previos como Oct 2026
--     o cobros menores fuera del Excel del mes en curso)
UPDATE public.verified_payments vp
SET
  sale_month_key = COALESCE(vp.original_close_month, vp.month_key),
  sale_date = COALESCE(vp.original_close_date, vp.payment_date),
  sale_week_code = CASE
    WHEN COALESCE(vp.original_close_month, vp.month_key) = vp.month_key THEN vp.week_code
    ELSE NULL
  END
WHERE vp.cerrado_reconciliation_id IS NULL
  AND vp.is_internal_payout = false
  AND vp.is_duplicate_refund_pending = false;

-- -----------------------------------------------------------------------------
-- 3. Vistas de contabilidad por cohortes (Postgres 15+ security_invoker = true)
-- -----------------------------------------------------------------------------

-- 3.1 Detalle fila a fila de ventas en Cerrado con cobro acumulado por cohorte
--     (al cobrar más tarde, suma a cohort_collected_eur y reduce cohort_pending_eur)
CREATE OR REPLACE VIEW public.v_cerrado_sales_cohort
WITH (security_invoker = true) AS
WITH linked_pay AS (
  SELECT
    vp.cerrado_reconciliation_id,
    COUNT(*) AS linked_payments_count,
    COALESCE(SUM(vp.amount_eur), 0)::numeric(12,2) AS cohort_collected_eur,
    COALESCE(SUM(vp.amount_usd), 0)::numeric(12,2) AS cohort_collected_usd,
    COALESCE(SUM(vp.amount_eur) FILTER (WHERE vp.month_key = vp.sale_month_key), 0)::numeric(12,2) AS collected_same_month_eur,
    COALESCE(SUM(vp.amount_eur) FILTER (WHERE vp.month_key > vp.sale_month_key), 0)::numeric(12,2) AS collected_later_months_eur,
    COALESCE(SUM(vp.amount_usd) FILTER (WHERE vp.month_key > vp.sale_month_key), 0)::numeric(12,2) AS collected_later_months_usd,
    MAX(vp.payment_date) AS last_payment_date
  FROM public.verified_payments vp
  WHERE vp.cerrado_reconciliation_id IS NOT NULL
    AND vp.is_internal_payout = false
    AND vp.is_duplicate_refund_pending = false
  GROUP BY vp.cerrado_reconciliation_id
)
SELECT
  c.id,
  c.month_key,
  c.week_code,
  c.in_excel,
  c.excel_row_num,
  c.excel_raw_name,
  c.client_name,
  c.funnel,
  c.funnel_label,
  c.closer_code,
  c.closer_label,
  c.sale_date,
  c.sale_date_label,
  c.excel_received_eur,
  c.excel_billed_eur,
  c.billed_eur,
  c.billed_usd,
  c.moved_to_delayed_cash,
  c.reconciliation_status,
  c.status_badge_tone,
  c.status_label,
  c.nexus_opportunity_id,
  c.verification_note,
  COALESCE(lp.linked_payments_count, 0) AS linked_payments_count,
  COALESCE(lp.cohort_collected_eur, 0)::numeric(12,2) AS cohort_collected_eur,
  COALESCE(lp.cohort_collected_usd, 0)::numeric(12,2) AS cohort_collected_usd,
  COALESCE(lp.collected_same_month_eur, 0)::numeric(12,2) AS collected_same_month_eur,
  COALESCE(lp.collected_later_months_eur, 0)::numeric(12,2) AS collected_later_months_eur,
  COALESCE(lp.collected_later_months_usd, 0)::numeric(12,2) AS collected_later_months_usd,
  GREATEST(c.billed_eur - COALESCE(lp.cohort_collected_eur, 0), 0)::numeric(12,2) AS cohort_pending_eur,
  lp.last_payment_date
FROM public.cerrado_reconciliations c
LEFT JOIN linked_pay lp ON lp.cerrado_reconciliation_id = c.id;

-- 3.2 Vista general MENSUAL (Cerrado · 3 KPIs en orden: facturado, recolectado_de_lo_facturado, recibido_de_anteriores)
CREATE OR REPLACE VIEW public.v_cerrado_cohort_monthly
WITH (security_invoker = true) AS
WITH billed AS (
  SELECT
    month_key,
    COUNT(*) FILTER (WHERE moved_to_delayed_cash = false) AS sales_rows,
    COALESCE(SUM(billed_eur) FILTER (WHERE moved_to_delayed_cash = false), 0)::numeric(12,2) AS facturado_eur,
    COALESCE(SUM(billed_usd) FILTER (WHERE moved_to_delayed_cash = false), 0)::numeric(12,2) AS facturado_usd
  FROM public.cerrado_reconciliations
  GROUP BY month_key
),
cohort_rec AS (
  SELECT
    sale_month_key AS month_key,
    COALESCE(SUM(amount_eur), 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
    COALESCE(SUM(amount_eur) FILTER (WHERE month_key = sale_month_key), 0)::numeric(12,2) AS recolectado_en_mismo_mes_eur,
    COALESCE(SUM(amount_eur) FILTER (WHERE month_key > sale_month_key), 0)::numeric(12,2) AS recolectado_meses_posteriores_eur,
    COALESCE(SUM(amount_usd) FILTER (WHERE month_key > sale_month_key), 0)::numeric(12,2) AS recolectado_meses_posteriores_usd
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
    AND sale_month_key IS NOT NULL
  GROUP BY sale_month_key
),
from_prev AS (
  SELECT
    month_key,
    COALESCE(SUM(amount_eur), 0)::numeric(12,2) AS recibido_de_anteriores_eur,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS recibido_de_anteriores_usd
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
    AND sale_month_key IS NOT NULL
    AND sale_month_key < month_key
  GROUP BY month_key
)
SELECT
  rm.month_key,
  COALESCE(b.sales_rows, 0) AS sales_rows,
  COALESCE(b.facturado_eur, 0)::numeric(12,2) AS facturado_eur,
  COALESCE(b.facturado_usd, 0)::numeric(12,2) AS facturado_usd,
  COALESCE(cr.recolectado_de_lo_facturado_eur, 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
  COALESCE(cr.recolectado_de_lo_facturado_usd, 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
  COALESCE(cr.recolectado_en_mismo_mes_eur, 0)::numeric(12,2) AS recolectado_en_mismo_mes_eur,
  COALESCE(cr.recolectado_meses_posteriores_eur, 0)::numeric(12,2) AS recolectado_meses_posteriores_eur,
  COALESCE(cr.recolectado_meses_posteriores_usd, 0)::numeric(12,2) AS recolectado_meses_posteriores_usd,
  COALESCE(fp.recibido_de_anteriores_eur, 0)::numeric(12,2) AS recibido_de_anteriores_eur,
  COALESCE(fp.recibido_de_anteriores_usd, 0)::numeric(12,2) AS recibido_de_anteriores_usd,
  GREATEST(COALESCE(b.facturado_eur, 0) - COALESCE(cr.recolectado_de_lo_facturado_eur, 0), 0)::numeric(12,2) AS pendiente_de_lo_facturado_eur
FROM public.reporting_months rm
LEFT JOIN billed b ON b.month_key = rm.month_key
LEFT JOIN cohort_rec cr ON cr.month_key = rm.month_key
LEFT JOIN from_prev fp ON fp.month_key = rm.month_key;

-- 3.3 Vista general SEMANAL (Cerrado · S1..S4, SF)
CREATE OR REPLACE VIEW public.v_cerrado_cohort_weekly
WITH (security_invoker = true) AS
WITH billed AS (
  SELECT
    month_key,
    week_code,
    COUNT(*) FILTER (WHERE moved_to_delayed_cash = false) AS sales_rows,
    COALESCE(SUM(billed_eur) FILTER (WHERE moved_to_delayed_cash = false), 0)::numeric(12,2) AS facturado_eur,
    COALESCE(SUM(billed_usd) FILTER (WHERE moved_to_delayed_cash = false), 0)::numeric(12,2) AS facturado_usd
  FROM public.cerrado_reconciliations
  GROUP BY month_key, week_code
),
cohort_rec AS (
  SELECT
    sale_month_key AS month_key,
    sale_week_code AS week_code,
    COALESCE(SUM(amount_eur), 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
    AND sale_month_key IS NOT NULL
    AND sale_week_code IS NOT NULL
  GROUP BY sale_month_key, sale_week_code
),
from_prev AS (
  SELECT
    w.month_key,
    w.week_code,
    COALESCE(SUM(vp.amount_eur), 0)::numeric(12,2) AS recibido_de_anteriores_eur,
    COALESCE(SUM(vp.amount_usd), 0)::numeric(12,2) AS recibido_de_anteriores_usd
  FROM public.reporting_weeks w
  JOIN public.verified_payments vp
    ON vp.month_key = w.month_key
   AND vp.week_code = w.week_code
   AND vp.is_internal_payout = false
   AND vp.is_duplicate_refund_pending = false
   AND (
     vp.sale_month_key < w.month_key
     OR (
       vp.sale_month_key = w.month_key
       AND w.start_date IS NOT NULL
       AND vp.sale_date < w.start_date
     )
   )
  GROUP BY w.month_key, w.week_code
)
SELECT
  w.month_key,
  w.week_code,
  w.sort_order,
  COALESCE(b.sales_rows, 0) AS sales_rows,
  COALESCE(b.facturado_eur, 0)::numeric(12,2) AS facturado_eur,
  COALESCE(b.facturado_usd, 0)::numeric(12,2) AS facturado_usd,
  COALESCE(cr.recolectado_de_lo_facturado_eur, 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
  COALESCE(cr.recolectado_de_lo_facturado_usd, 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
  COALESCE(fp.recibido_de_anteriores_eur, 0)::numeric(12,2) AS recibido_de_anteriores_eur,
  COALESCE(fp.recibido_de_anteriores_usd, 0)::numeric(12,2) AS recibido_de_anteriores_usd,
  GREATEST(COALESCE(b.facturado_eur, 0) - COALESCE(cr.recolectado_de_lo_facturado_eur, 0), 0)::numeric(12,2) AS pendiente_de_lo_facturado_eur
FROM public.reporting_weeks w
LEFT JOIN billed b ON b.month_key = w.month_key AND b.week_code = w.week_code
LEFT JOIN cohort_rec cr ON cr.month_key = w.month_key AND cr.week_code = w.week_code
LEFT JOIN from_prev fp ON fp.month_key = w.month_key AND fp.week_code = w.week_code;

-- 3.4 Por embudo concreto MENSUAL (VSL, Social, Webinar, Back-end · 6 KPIs exactos en orden)
CREATE OR REPLACE VIEW public.v_funnel_cohort_monthly
WITH (security_invoker = true) AS
WITH funnels AS (
  SELECT rm.month_key, f.funnel
  FROM public.reporting_months rm
  CROSS JOIN (VALUES ('vsl'::public.funnel_type), ('social'::public.funnel_type), ('webinar'::public.funnel_type), ('backend'::public.funnel_type)) AS f(funnel)
),
ads AS (
  SELECT
    month_key,
    funnel,
    COALESCE(SUM(spend), 0)::numeric(12,2) AS dinero_invertido_eur,
    COALESCE(SUM(clicks), 0) AS clicks,
    COALESCE(SUM(impressions), 0) AS impressions,
    COALESCE(SUM(nexus_opportunities_count), 0) AS nexus_opportunities_count
  FROM public.meta_ads_weekly_metrics
  GROUP BY month_key, funnel
),
billed AS (
  SELECT
    month_key,
    funnel,
    COUNT(*) FILTER (WHERE stage_status IN ('cerrado','cerrado_parcial','cerrado_reserva','cerrado_comprometido') AND excluded_from_funnel_cash = false) AS active_sales_count,
    COALESCE(SUM(billed_eur) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS facturado_eur,
    COALESCE(SUM(billed_usd) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS facturado_usd
  FROM public.funnel_operations
  GROUP BY month_key, funnel
),
cohort_rec AS (
  SELECT
    sale_month_key AS month_key,
    funnel,
    COALESCE(SUM(amount_eur), 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
    COALESCE(SUM(amount_eur) FILTER (WHERE month_key > sale_month_key), 0)::numeric(12,2) AS recolectado_meses_posteriores_eur
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
    AND sale_month_key IS NOT NULL
  GROUP BY sale_month_key, funnel
),
from_prev AS (
  SELECT
    month_key,
    funnel,
    COALESCE(SUM(amount_eur), 0)::numeric(12,2) AS recibido_de_anteriores_eur,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS recibido_de_anteriores_usd
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
    AND sale_month_key IS NOT NULL
    AND sale_month_key < month_key
  GROUP BY month_key, funnel
)
SELECT
  fn.month_key,
  fn.funnel,
  COALESCE(a.dinero_invertido_eur, 0)::numeric(12,2) AS dinero_invertido_eur,
  COALESCE(b.facturado_eur, 0)::numeric(12,2) AS facturado_eur,
  COALESCE(b.facturado_usd, 0)::numeric(12,2) AS facturado_usd,
  COALESCE(cr.recolectado_de_lo_facturado_eur, 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
  COALESCE(cr.recolectado_de_lo_facturado_usd, 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
  COALESCE(cr.recolectado_meses_posteriores_eur, 0)::numeric(12,2) AS recolectado_meses_posteriores_eur,
  COALESCE(fp.recibido_de_anteriores_eur, 0)::numeric(12,2) AS recibido_de_anteriores_eur,
  COALESCE(fp.recibido_de_anteriores_usd, 0)::numeric(12,2) AS recibido_de_anteriores_usd,
  CASE
    WHEN COALESCE(a.dinero_invertido_eur, 0) > 0
      THEN ROUND(COALESCE(b.facturado_eur, 0) / a.dinero_invertido_eur, 2)
    ELSE NULL
  END AS roas_facturado,
  CASE
    WHEN COALESCE(a.dinero_invertido_eur, 0) > 0
      THEN ROUND(COALESCE(cr.recolectado_de_lo_facturado_eur, 0) / a.dinero_invertido_eur, 2)
    ELSE NULL
  END AS cash_collected_roas,
  COALESCE(b.active_sales_count, 0) AS active_sales_count,
  COALESCE(a.clicks, 0) AS clicks,
  COALESCE(a.impressions, 0) AS impressions,
  COALESCE(a.nexus_opportunities_count, 0) AS nexus_opportunities_count
FROM funnels fn
LEFT JOIN ads a ON a.month_key = fn.month_key AND a.funnel = fn.funnel
LEFT JOIN billed b ON b.month_key = fn.month_key AND b.funnel = fn.funnel
LEFT JOIN cohort_rec cr ON cr.month_key = fn.month_key AND cr.funnel = fn.funnel
LEFT JOIN from_prev fp ON fp.month_key = fn.month_key AND fp.funnel = fn.funnel;

-- 3.5 Por embudo concreto SEMANAL (VSL, Social, Webinar, Back-end · S1..S4, SF)
CREATE OR REPLACE VIEW public.v_funnel_cohort_weekly
WITH (security_invoker = true) AS
WITH wf AS (
  SELECT w.month_key, w.week_code, w.start_date, w.sort_order, f.funnel
  FROM public.reporting_weeks w
  CROSS JOIN (VALUES ('vsl'::public.funnel_type), ('social'::public.funnel_type), ('webinar'::public.funnel_type), ('backend'::public.funnel_type)) AS f(funnel)
),
ads AS (
  SELECT
    month_key,
    week_code,
    funnel,
    COALESCE(SUM(spend), 0)::numeric(12,2) AS dinero_invertido_eur,
    COALESCE(SUM(clicks), 0) AS clicks,
    COALESCE(SUM(impressions), 0) AS impressions,
    COALESCE(SUM(nexus_opportunities_count), 0) AS nexus_opportunities_count
  FROM public.meta_ads_weekly_metrics
  GROUP BY month_key, week_code, funnel
),
billed AS (
  SELECT
    month_key,
    week_code,
    funnel,
    COUNT(*) FILTER (WHERE stage_status IN ('cerrado','cerrado_parcial','cerrado_reserva','cerrado_comprometido') AND excluded_from_funnel_cash = false) AS active_sales_count,
    COALESCE(SUM(billed_eur) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS facturado_eur,
    COALESCE(SUM(billed_usd) FILTER (WHERE excluded_from_funnel_cash = false), 0)::numeric(12,2) AS facturado_usd
  FROM public.funnel_operations
  GROUP BY month_key, week_code, funnel
),
cohort_rec AS (
  SELECT
    sale_month_key AS month_key,
    sale_week_code AS week_code,
    funnel,
    COALESCE(SUM(amount_eur), 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
    COALESCE(SUM(amount_usd), 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd
  FROM public.verified_payments
  WHERE is_internal_payout = false
    AND is_duplicate_refund_pending = false
    AND sale_month_key IS NOT NULL
    AND sale_week_code IS NOT NULL
  GROUP BY sale_month_key, sale_week_code, funnel
),
from_prev AS (
  SELECT
    w.month_key,
    w.week_code,
    vp.funnel,
    COALESCE(SUM(vp.amount_eur), 0)::numeric(12,2) AS recibido_de_anteriores_eur,
    COALESCE(SUM(vp.amount_usd), 0)::numeric(12,2) AS recibido_de_anteriores_usd
  FROM public.reporting_weeks w
  JOIN public.verified_payments vp
    ON vp.month_key = w.month_key
   AND vp.week_code = w.week_code
   AND vp.is_internal_payout = false
   AND vp.is_duplicate_refund_pending = false
   AND (
     vp.sale_month_key < w.month_key
     OR (
       vp.sale_month_key = w.month_key
       AND w.start_date IS NOT NULL
       AND vp.sale_date < w.start_date
     )
   )
  GROUP BY w.month_key, w.week_code, vp.funnel
)
SELECT
  wf.month_key,
  wf.week_code,
  wf.sort_order,
  wf.funnel,
  COALESCE(a.dinero_invertido_eur, 0)::numeric(12,2) AS dinero_invertido_eur,
  COALESCE(b.facturado_eur, 0)::numeric(12,2) AS facturado_eur,
  COALESCE(b.facturado_usd, 0)::numeric(12,2) AS facturado_usd,
  COALESCE(cr.recolectado_de_lo_facturado_eur, 0)::numeric(12,2) AS recolectado_de_lo_facturado_eur,
  COALESCE(cr.recolectado_de_lo_facturado_usd, 0)::numeric(12,2) AS recolectado_de_lo_facturado_usd,
  COALESCE(fp.recibido_de_anteriores_eur, 0)::numeric(12,2) AS recibido_de_anteriores_eur,
  COALESCE(fp.recibido_de_anteriores_usd, 0)::numeric(12,2) AS recibido_de_anteriores_usd,
  CASE
    WHEN COALESCE(a.dinero_invertido_eur, 0) > 0
      THEN ROUND(COALESCE(b.facturado_eur, 0) / a.dinero_invertido_eur, 2)
    ELSE NULL
  END AS roas_facturado,
  CASE
    WHEN COALESCE(a.dinero_invertido_eur, 0) > 0
      THEN ROUND(COALESCE(cr.recolectado_de_lo_facturado_eur, 0) / a.dinero_invertido_eur, 2)
    ELSE NULL
  END AS cash_collected_roas,
  COALESCE(b.active_sales_count, 0) AS active_sales_count,
  COALESCE(a.clicks, 0) AS clicks,
  COALESCE(a.impressions, 0) AS impressions,
  COALESCE(a.nexus_opportunities_count, 0) AS nexus_opportunities_count
FROM wf
LEFT JOIN ads a ON a.month_key = wf.month_key AND a.week_code = wf.week_code AND a.funnel = wf.funnel
LEFT JOIN billed b ON b.month_key = wf.month_key AND b.week_code = wf.week_code AND b.funnel = wf.funnel
LEFT JOIN cohort_rec cr ON cr.month_key = wf.month_key AND cr.week_code = wf.week_code AND cr.funnel = wf.funnel
LEFT JOIN from_prev fp ON fp.month_key = wf.month_key AND fp.week_code = wf.week_code AND fp.funnel = wf.funnel;

-- -----------------------------------------------------------------------------
-- 4. Grants explícitos sobre las nuevas vistas (solo authenticated, nunca anon)
-- -----------------------------------------------------------------------------
REVOKE ALL ON
  public.v_cerrado_sales_cohort,
  public.v_cerrado_cohort_monthly,
  public.v_cerrado_cohort_weekly,
  public.v_funnel_cohort_monthly,
  public.v_funnel_cohort_weekly
FROM anon;

GRANT SELECT ON
  public.v_cerrado_sales_cohort,
  public.v_cerrado_cohort_monthly,
  public.v_cerrado_cohort_weekly,
  public.v_funnel_cohort_monthly,
  public.v_funnel_cohort_weekly
TO authenticated;

COMMIT;
