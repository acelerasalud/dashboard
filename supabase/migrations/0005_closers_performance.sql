-- 0005_closers_performance.sql
-- Eficacia de closers (Andrea, Rubén Chumillas, Alex): llamadas, cierres, % cierre,
-- facturado y recolectado de lo facturado. General (funnel='all') + por embudo.
--
-- Ya aplicada en producción (proyecto live lwjrvgvdtbvnvlgbknpu). Copia de referencia.
--
-- Reglas:
--  * Llamadas  = public.sales_calls con is_counted_call = true, por call_date.
--  * Cierres   = public.cerrado_reconciliations con moved_to_delayed_cash = false,
--                reconciliation_status <> 'baja' y billed_eur > 0, por sale_date
--                (si sale_date es NULL, se imputa al mes de month_key). Misma regla que
--                get_cerrado_cohort_range (0004) para que los cierres cuadren con Facturado.
--  * Recolectado de lo facturado = cobros verificados vinculados a esas ventas
--                (v_cerrado_sales_cohort.cohort_collected_eur, norma de cohortes 0003).
--  * close_rate_pct = ROUND(cierres / NULLIF(llamadas,0) * 100, 2).
--
-- Auditoría de closer_code (20-dic-2026):
--  * cerrado_reconciliations y funnel_operations: 0 filas sin closer_code en nov/dic.
--  * sales_calls: 18 filas sin closer_code (17 social nov-2026, 1 webinar dic-2026).
--    Comprobado en Nexus (Bkb2lRyzP6o8wMaJvUCl): las 17 de social no tienen assignedTo
--    ni citas con usuario asignado; 'María Huertas Vidal Giménez' (opp Mb2vzTtuUiLEpHnaUOd7,
--    won) tiene cita asignada a WjPusuwoHSVck38L6ugS, que no es Alex/Rubén/Andrea, y no
--    está en cerrado_reconciliations. No se reasignan (no se inventa closer).
--  * Desfase conocido: Clara Isarre (andrea) figura como 'cierre' en sales_calls el
--    12-nov, pero la venta se factura el 18-dic en Cerrado → cuenta como cierre de dic.

CREATE OR REPLACE VIEW public.v_closers_performance_monthly
WITH (security_invoker = true) AS
WITH main_closers AS (
  SELECT code AS closer_code, display_name AS closer_name,
         CASE code WHEN 'andrea' THEN 1 WHEN 'ruben' THEN 2 ELSE 3 END AS ord
  FROM public.closers WHERE code IN ('andrea','ruben','alex')
),
funnels AS (SELECT unnest(ARRAY['all','vsl','social','webinar','backend']) AS funnel),
months AS (
  SELECT DISTINCT month_key FROM public.sales_calls
  UNION SELECT DISTINCT COALESCE(to_char(sale_date,'YYYY-MM'), month_key) FROM public.cerrado_reconciliations
),
calls AS (
  SELECT to_char(s.call_date,'YYYY-MM') AS month_key, s.closer_code, s.funnel::text AS funnel, COUNT(*) AS n
  FROM public.sales_calls s
  WHERE s.is_counted_call AND s.closer_code IN ('andrea','ruben','alex')
  GROUP BY 1,2,3
),
sales AS (
  SELECT COALESCE(to_char(c.sale_date,'YYYY-MM'), c.month_key) AS month_key, c.closer_code, c.funnel::text AS funnel,
         COUNT(*) FILTER (WHERE c.reconciliation_status::text <> 'baja' AND c.billed_eur > 0) AS n,
         COALESCE(SUM(c.billed_eur),0) AS facturado_eur,
         COALESCE(SUM(c.cohort_collected_eur),0) AS rec_eur
  FROM public.v_cerrado_sales_cohort c
  WHERE c.moved_to_delayed_cash = false AND c.closer_code IN ('andrea','ruben','alex')
  GROUP BY 1,2,3
),
grid AS (SELECT m.month_key, mc.*, f.funnel FROM months m CROSS JOIN main_closers mc CROSS JOIN funnels f),
agg AS (
  SELECT g.month_key, g.closer_code, g.closer_name, g.funnel, g.ord,
    COALESCE((SELECT SUM(n) FROM calls c WHERE c.month_key=g.month_key AND c.closer_code=g.closer_code AND (g.funnel='all' OR c.funnel=g.funnel)),0)::int AS llamadas_count,
    COALESCE((SELECT SUM(n) FROM sales s WHERE s.month_key=g.month_key AND s.closer_code=g.closer_code AND (g.funnel='all' OR s.funnel=g.funnel)),0)::int AS cierres_count,
    COALESCE((SELECT SUM(facturado_eur) FROM sales s WHERE s.month_key=g.month_key AND s.closer_code=g.closer_code AND (g.funnel='all' OR s.funnel=g.funnel)),0)::numeric(12,2) AS facturado_eur,
    COALESCE((SELECT SUM(rec_eur) FROM sales s WHERE s.month_key=g.month_key AND s.closer_code=g.closer_code AND (g.funnel='all' OR s.funnel=g.funnel)),0)::numeric(12,2) AS recolectado_de_lo_facturado_eur
  FROM grid g
)
SELECT month_key, closer_code, closer_name, funnel, llamadas_count, cierres_count,
  ROUND((cierres_count::numeric / NULLIF(llamadas_count,0)) * 100, 2) AS close_rate_pct,
  facturado_eur, recolectado_de_lo_facturado_eur
FROM agg
ORDER BY month_key, ord, array_position(ARRAY['all','vsl','social','webinar','backend'], funnel);

REVOKE ALL ON public.v_closers_performance_monthly FROM anon;
GRANT SELECT ON public.v_closers_performance_monthly TO authenticated;

CREATE OR REPLACE FUNCTION public.get_closers_performance_range(p_start date, p_end date)
RETURNS TABLE (
  closer_code text, closer_name text, funnel text,
  llamadas_count integer, cierres_count integer, close_rate_pct numeric,
  facturado_eur numeric(12,2), recolectado_de_lo_facturado_eur numeric(12,2)
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  WITH main_closers AS (
    SELECT code AS closer_code, display_name AS closer_name,
           CASE code WHEN 'andrea' THEN 1 WHEN 'ruben' THEN 2 ELSE 3 END AS ord
    FROM public.closers WHERE code IN ('andrea','ruben','alex')
  ),
  funnels AS (SELECT f, i FROM unnest(ARRAY['all','vsl','social','webinar','backend']) WITH ORDINALITY AS t(f,i)),
  calls AS (
    SELECT s.closer_code, s.funnel::text AS funnel
    FROM public.sales_calls s
    WHERE s.is_counted_call AND s.call_date BETWEEN p_start AND p_end
  ),
  sales AS (
    SELECT c.closer_code, c.funnel::text AS funnel, c.reconciliation_status::text AS st, c.billed_eur, c.cohort_collected_eur
    FROM public.v_cerrado_sales_cohort c
    WHERE c.moved_to_delayed_cash = false
      AND (
        (c.sale_date IS NOT NULL AND c.sale_date BETWEEN p_start AND p_end)
        OR (c.sale_date IS NULL
            AND p_start <= to_date(c.month_key || '-01','YYYY-MM-DD')
            AND p_end >= LEAST(
              (date_trunc('month', to_date(c.month_key || '-01','YYYY-MM-DD')) + interval '1 month - 1 day')::date,
              (to_date(c.month_key || '-01','YYYY-MM-DD') + interval '19 days')::date))
      )
  ),
  agg AS (
    SELECT mc.closer_code, mc.closer_name, fu.f AS funnel, mc.ord, fu.i,
      (SELECT COUNT(*) FROM calls c WHERE c.closer_code = mc.closer_code AND (fu.f='all' OR c.funnel=fu.f))::int AS llamadas_count,
      (SELECT COUNT(*) FROM sales s WHERE s.closer_code = mc.closer_code AND (fu.f='all' OR s.funnel=fu.f) AND s.st <> 'baja' AND s.billed_eur > 0)::int AS cierres_count,
      (SELECT COALESCE(SUM(s.billed_eur),0) FROM sales s WHERE s.closer_code = mc.closer_code AND (fu.f='all' OR s.funnel=fu.f))::numeric(12,2) AS facturado_eur,
      (SELECT COALESCE(SUM(s.cohort_collected_eur),0) FROM sales s WHERE s.closer_code = mc.closer_code AND (fu.f='all' OR s.funnel=fu.f))::numeric(12,2) AS recolectado_de_lo_facturado_eur
    FROM main_closers mc CROSS JOIN funnels fu
  )
  SELECT closer_code, closer_name, funnel, llamadas_count, cierres_count,
    ROUND((cierres_count::numeric / NULLIF(llamadas_count,0)) * 100, 2),
    facturado_eur, recolectado_de_lo_facturado_eur
  FROM agg ORDER BY ord, i;
$$;

REVOKE ALL ON FUNCTION public.get_closers_performance_range(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_closers_performance_range(date, date) TO authenticated;
